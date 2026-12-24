import { lib, game, ui, get, ai, _status } from "noname";

export const type = "extension";

export default function (): importExtensionConfig {
	return {
		name: "ai_companion",
		editable: false,
		connect: false,
		content: function () {
			if (!lib.skill._ai_companion_brain) {
				lib.skill._ai_companion_brain = {
					charlotte: true,
					silent: true,
					group: [
						"_ai_companion_brain_logCard",
						"_ai_companion_brain_logDamage",
						"_ai_companion_brain_logDraw",
						"_ai_companion_brain_decide",
					],
					subSkill: {
						logCard: {
							trigger: {
								global: "useCardAfter",
							},
							silent: true,
							async content(event, trigger) {
								const logs: string[] = (_status._aiCompanionLogs ??= []);
								const targets = (trigger.targets ?? []).map((t: Player) => get.translation(t.name)).join("、");
								const line = `第${game.roundNumber || 1}轮 ${get.translation(trigger.player.name)} 使用【${get.translation(trigger.card.name)}】${targets ? `→${targets}` : ""}`;
								logs.push(line);
								if (logs.length > 30) {
									logs.shift();
								}
								if (trigger.skill) {
									const stats = (_status._aiCompanionSkillStats ??= {});
									const gid = trigger.player.name;
									stats[gid] = stats[gid] || {};
									stats[gid][trigger.skill] = (stats[gid][trigger.skill] || 0) + 1;
								}
							},
						},
						logDamage: {
							trigger: {
								global: "damageSource",
							},
							silent: true,
							async content(event, trigger) {
								const logs: string[] = (_status._aiCompanionLogs ??= []);
								const src = trigger.source ? get.translation(trigger.source.name) : "无来源";
								logs.push(`第${game.roundNumber || 1}轮 ${src} 对 ${get.translation(trigger.player.name)} 造成 ${trigger.num} 点伤害`);
								if (logs.length > 30) {
									logs.shift();
								}
								if (trigger.source) {
									const dmg = (_status._aiCompanionDamageStats ??= {});
									dmg[trigger.source.name] = (dmg[trigger.source.name] || 0) + (trigger.num || 1);
								}
							},
						},
						logDraw: {
							trigger: {
								global: "drawAfter",
							},
							silent: true,
							async content(event, trigger) {
								const draws = (_status._aiCompanionDrawStats ??= {});
								const gid = trigger.player.name;
								draws[gid] = (draws[gid] || 0) + (trigger.num || 1);
							},
						},
						decide: {
							trigger: {
								player: "phaseUseBegin",
							},
							silent: true,
							filter(event, player) {
								if (!lib.config.extension_ai_companion_enable_llm) {
									return false;
								}
								// 仅对 AI 控制角色启用慢思考（人类玩家手操不拦截）
								if (player === game.me && !_status.auto) {
									return false;
								}
								if (lib.config.extension_ai_companion_diy_only && !String(player.name || "").startsWith("diy_")) {
									return false;
								}
								// 离线熔断：服务未启动时 15 秒内直接走原生快思考，零卡顿
								if (_status._aiCompanionOfflineUntil && Date.now() < _status._aiCompanionOfflineUntil) {
									return false;
								}
								return player.isIn();
							},
							async content(event, trigger, player) {
								const serverUrl = String(lib.config.extension_ai_companion_server_url || "http://127.0.0.1:8787").replace(/\/+$/, "");
								const timeoutMs = Number(lib.config.extension_ai_companion_timeout_ms || 3000) || 3000;
								const enableBubbles = lib.config.extension_ai_companion_enable_bubbles !== false;

								// 1. 构建合法动作清单（出牌阶段首轮关键动作 + 技能）
								const legalActions: Array<Record<string, any>> = [];
								const actionExecMap: Array<{ type: string; card?: Card; target?: Player; skillId?: string }> = [];
								let nextId = 1;

								// 可发动的出牌阶段主动技
								for (const skillId of player.getSkills(null, false, false)) {
									const info = lib.skill[skillId];
									if (!info) {
										continue;
									}
									const enabled = info.enable === "phaseUse" || (Array.isArray(info.enable) && info.enable.includes("phaseUse"));
									if (!enabled) {
										continue;
									}
									if (typeof info.usable === "number" && player.countUsed(skillId) >= info.usable) {
										continue;
									}
									if (typeof info.filter === "function" && !info.filter(event, player)) {
										continue;
									}
									// 仅将无需复杂选牌/单步可执行的技能或简单目标技能直接暴露，复杂交互技留给原生快脑兜底
									if (!info.filterCard && !info.filterTarget) {
										legalActions.push({
											action_id: nextId,
											type: "use_skill",
											skill_id: skillId,
											label: `发动技能【${get.translation(skillId)}】`,
											heuristic_score: 6,
										});
										actionExecMap[nextId] = { type: "use_skill", skillId };
										nextId++;
									}
								}

								// 可直接使用的手牌（限定常见单目标/自身牌，严格遵守距离与次数）
								const handCards: Card[] = player.getCards("h");
								const enemies = game.filterPlayer(p => p !== player && p.isIn());
								for (const card of handCards) {
									if (legalActions.length >= 12) {
										break;
									}
									const cType = get.type(card);
									if (cType === "equip" && player.canEquip(card)) {
										legalActions.push({
											action_id: nextId,
											type: "use_card",
											card_name: card.name,
											label: `装备【${get.translation(card.name)}】`,
											heuristic_score: get.equipValue(card, player),
										});
										actionExecMap[nextId] = { type: "use_card", card, target: player };
										nextId++;
										continue;
									}
									if (["wuzhong", "taoyuan", "wugu"].includes(card.name) && player.canUse(card, player, true)) {
										legalActions.push({
											action_id: nextId,
											type: "use_card",
											card_name: card.name,
											label: `使用【${get.translation(card.name)}】`,
											heuristic_score: 8,
										});
										actionExecMap[nextId] = { type: "use_card", card, target: player };
										nextId++;
										continue;
									}
									if (card.name === "tao" && player.isDamaged() && player.canUse(card, player, true)) {
										legalActions.push({
											action_id: nextId,
											type: "use_card",
											card_name: "tao",
											label: "使用【桃】回复1点体力",
											heuristic_score: 9,
										});
										actionExecMap[nextId] = { type: "use_card", card, target: player };
										nextId++;
										continue;
									}
									if (["sha", "juedou", "guohe", "shunshou", "lebu", "bingliang"].includes(card.name)) {
										for (const target of enemies) {
											if (!player.canUse(card, target, true)) {
												continue;
											}
											const eff = get.effect(target, card, player, player);
											if (eff <= 0) {
												continue;
											}
											legalActions.push({
												action_id: nextId,
												type: "use_card",
												card_name: card.name,
												target_seat: game.players.indexOf(target) + 1,
												target_name: get.translation(target.name),
												label: `对 ${get.translation(target.name)} 使用【${get.translation(card.name)}】`,
												heuristic_score: Number(eff.toFixed(2)),
											});
											actionExecMap[nextId] = { type: "use_card", card, target };
											nextId++;
											if (legalActions.length >= 12) {
												break;
											}
										}
									}
								}

								// 总是提供“交由原生 AI 继续常规出牌”动作（避免漏掉复杂组合技）
								legalActions.push({
									action_id: 0,
									type: "end_phase",
									label: "保持原节奏（由内置快脑继续处理剩余牌局）",
									heuristic_score: 0.1,
								});

								if (legalActions.length <= 1) {
									return;
								}

								// 2. 提取严格反透视牌局 JSON（严禁读取他人暗手牌）
								const marks: Record<string, string | number> = {};
								for (const key of Object.keys(player.marks || {})) {
									const exps = player.getExpansions?.(key);
									if (exps?.length) {
										marks[get.translation(key) || key] = exps.length;
									} else if (player.countMark?.(key) > 0) {
										marks[get.translation(key) || key] = player.countMark(key);
									} else if (typeof player.storage?.[key] === "number") {
										marks[get.translation(key) || key] = player.storage[key];
									}
								}

								const diySkillsContext: Record<string, { name: string; desc: string }> = {};
								for (const p of game.players) {
									for (const s of p.getSkills(null, false, false)) {
										if (String(s).startsWith("diy_") && !diySkillsContext[s]) {
											diySkillsContext[s] = {
												name: get.translation(s),
												desc: lib.translate[`${s}_info`] || "",
											};
										}
									}
								}

								const payload = {
									round: game.roundNumber || 1,
									phase_owner_seat: game.players.indexOf(player) + 1,
									self: {
										seat: game.players.indexOf(player) + 1,
										general_id: player.name,
										general_name: get.translation(player.name),
										identity: player.identity || "unknown",
										hp: player.hp,
										max_hp: player.maxHp,
										hand_cards: handCards.map(c => ({
											name: get.translation(c.name),
											suit: get.suit(c) || "",
											number: get.number(c) || 0,
										})),
										equips: player.getCards("e").map((c: Card) => get.translation(c.name)),
										judges: player.getCards("j").map((c: Card) => get.translation(c.name)),
										marks,
									},
									players: game.players.map((p: Player, idx: number) => ({
										seat: idx + 1,
										general_id: p.name,
										general_name: get.translation(p.name),
										distance: p === player ? 0 : get.distance(player, p),
										hp: p.hp,
										max_hp: p.maxHp,
										hand_count: p.countCards("h"),
										equips: p.getCards("e").map((c: Card) => get.translation(c.name)),
										judges: p.getCards("j").map((c: Card) => get.translation(c.name)),
										identity_hint: p.identityShown ? p.identity : get.attitude(player, p) > 0 ? "疑似友方" : get.attitude(player, p) < 0 ? "疑似敌方" : "不明",
										alive: p.isAlive(),
										out: p.isOut(),
									})),
									diy_skills_context: diySkillsContext,
									recent_logs: (_status._aiCompanionLogs ?? []).slice(-5),
									legal_actions: legalActions,
								};

								// 3. 异步请求本地陪玩大脑，超时自动降级
								const controller = new AbortController();
								const timer = setTimeout(() => controller.abort(), timeoutMs);
								try {
									const res = await fetch(`${serverUrl}/decide`, {
										method: "POST",
										headers: { "Content-Type": "application/json" },
										body: JSON.stringify(payload),
										signal: controller.signal,
									});
									clearTimeout(timer);
									if (!res.ok) {
										return;
									}
									const decision = (await res.json()) as { action_id: number; bubble_text?: string };
									if (enableBubbles && decision.bubble_text) {
										player.chat(decision.bubble_text);
									}
									const exec = actionExecMap[decision.action_id];
									if (!exec || decision.action_id === 0) {
										return;
									}
									if (exec.type === "use_skill" && exec.skillId) {
										await player.useSkill({ skill: exec.skillId });
									} else if (exec.type === "use_card" && exec.card && exec.target && player.getCards("h").includes(exec.card)) {
										await player.useCard({
											card: exec.card,
											cards: [exec.card],
											targets: [exec.target],
										});
									}
								} catch {
									clearTimeout(timer);
									// 服务离线或超时：开启 15s 熔断，静默降级至无名杀原生快脑
									_status._aiCompanionOfflineUntil = Date.now() + 15000;
								}
							},
						},
					},
				};
			}

			// 战后自动上报 /reflect（非侵入式包装 game.over）
			if (typeof game.over === "function" && !game.over._aiCompanionWrapped) {
				const rawOver = game.over.bind(game);
				const wrappedOver = function (...args: any[]) {
					try {
						if (lib.config.extension_ai_companion_auto_reflect !== false && !(_status._aiCompanionOfflineUntil && Date.now() < _status._aiCompanionOfflineUntil)) {
							const serverUrl = String(lib.config.extension_ai_companion_server_url || "http://127.0.0.1:8787").replace(/\/+$/, "");
							const allPlayers: Player[] = [...(game.players || []), ...(game.dead || [])];
							const dmgStats = _status._aiCompanionDamageStats || {};
							const drawStats = _status._aiCompanionDrawStats || {};
							const skillStats = _status._aiCompanionSkillStats || {};
							const diySkillsContext: Record<string, { name: string; desc: string }> = {};
							for (const p of allPlayers) {
								for (const s of p.skills || []) {
									if (String(s).startsWith("diy_") && !diySkillsContext[s]) {
										diySkillsContext[s] = {
											name: get.translation(s),
											desc: lib.translate[`${s}_info`] || "",
										};
									}
								}
							}
							const reflectPayload = {
								match_id: `match_${Date.now()}`,
								rounds: game.roundNumber || 1,
								winner_side: String(args[0] ?? "unknown"),
								generals: allPlayers.map(p => ({
									general_id: p.name,
									general_name: get.translation(p.name),
									identity: p.identity || "unknown",
									won: p.isAlive(),
									survived_rounds: game.roundNumber || 1,
									damage_dealt: dmgStats[p.name] || 0,
									cards_drawn: drawStats[p.name] || 0,
									skill_triggers: skillStats[p.name] || {},
								})),
								key_events: (_status._aiCompanionLogs || []).slice(-20),
								diy_skills_context: diySkillsContext,
							};
							fetch(`${serverUrl}/reflect`, {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify(reflectPayload),
							}).catch(() => {});
						}
					} catch {}
					return rawOver(...args);
				};
				(wrappedOver as any)._aiCompanionWrapped = true;
				game.over = wrappedOver;
			}
		},
		precontent: function () {},
		config: {
			enable_llm: {
				name: "启用慢思考（LLM 陪玩大脑）",
				intro: "关闭时全部由无名杀原生 AI 快思考接管",
				init: true,
			},
			diy_only: {
				name: "仅对 DIY 武将启用慢思考",
				intro: "开启后仅对 diy_ 前缀武将调用本地大脑，提升整局流畅度",
				init: true,
			},
			enable_bubbles: {
				name: "启用牌桌互动吐槽气泡",
				intro: "LLM 返回动作时在武将头像旁弹出简短台词气泡",
				init: true,
			},
			auto_reflect: {
				name: "战后自动复盘进化记忆",
				intro: "每局结束自动向本地服务上报战报，提炼策略记忆写入 Markdown",
				init: true,
			},
			server_url: {
				name: "本地陪玩服务地址",
				intro: "默认 http://127.0.0.1:8787",
				init: "http://127.0.0.1:8787",
				input: true,
			},
			timeout_ms: {
				name: "慢思考超时降级（毫秒）",
				intro: "超时后自动降级回原生 AI，绝不卡死牌局",
				init: "3000",
				item: {
					"1500": "1500ms",
					"3000": "3000ms（推荐）",
					"5000": "5000ms",
				},
			},
		},
		help: {},
		package: {
			character: {
				character: {},
				translate: {},
			},
			card: {
				card: {},
				translate: {},
				list: [],
			},
			skill: {
				skill: {},
				translate: {},
			},
			intro: "LLM AI 陪玩与复盘记忆进化桥接扩展（快慢双脑路由 + 牌桌气泡互动 + 战后自动复盘）",
			author: "AI Companion",
			diskURL: "",
			forumURL: "",
			version: "1.0",
		},
		files: { character: [], card: [], skill: [], audio: [] },
	};
}

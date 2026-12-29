import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const jbhcPack: PackBundle = {
	sortKey: "reconstruct_sgs_jbhc",
	sortName: "江表虎臣",
	character: {
		diy_jbhc_mou_xusheng: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_jbhc_xiebei", "diy_jbhc_yicheng"],
			img: "extension/reconstruct_sgs/image/character/diy_jbhc_mou_xusheng.webp",
		},
		diy_jbhc_taishici: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_jbhc_tianyi", "diy_jbhc_hanzhan"],
			img: "extension/reconstruct_sgs/image/character/diy_jbhc_taishici.webp",
		},
		diy_jbhc_sunjian: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_zhenhun", "diy_wulie"],
			img: "extension/reconstruct_sgs/image/character/diy_jbhc_sunjian.webp",
		},
		diy_jbhc_sunshangxiang: {
			sex: "female",
			group: "wu",
			hp: 4,
			skills: ["diy_zhenlie", "diy_saran"],
			img: "extension/reconstruct_sgs/image/character/diy_jbhc_sunshangxiang.webp",
		},
	},
	characterTitle: {
		diy_jbhc_mou_xusheng: "百里疑城",
		diy_jbhc_taishici: "笃烈之士",
		diy_jbhc_sunjian: "江东猛虎",
		diy_jbhc_sunshangxiang: "枭姬飒然",
	},
	skill: {
		diy_jbhc_xiebei: {
			audio: "repojun",
			marktext: "偕",
			intro: {
				content(storage) {
					return storage ? `偕备角色：${get.translation(storage)}` : "未选择偕备角色";
				},
			},
			onremove(player) {
				delete player.storage.diy_jbhc_xiebei;
			},
			group: ["diy_jbhc_xiebei_start", "diy_jbhc_xiebei_trigger", "diy_jbhc_xiebei_roundEnd"],
			subSkill: {
				start: {
					audio: "repojun",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					filter(event) {
						return event.name !== "phase" || game.phaseNumber === 0;
					},
					async cost(event, trigger, player) {
						event.result = await player
							.chooseTarget({
								prompt: "偕备：你可以选择一名其他角色作为【偕备】角色",
								filterTarget: lib.filter.notMe,
								ai(target) {
									return get.attitude(player, target);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						player.storage.diy_jbhc_xiebei = target;
						player.markSkill("diy_jbhc_xiebei");
						game.log(player, "选择了", target, "作为【偕备】角色");
					},
				},
				trigger: {
					audio: "repojun",
					usable: 1,
					trigger: {
						global: "phaseDiscardBegin",
					},
					filter(event, player) {
						const ally: Player | undefined = player.storage.diy_jbhc_xiebei;
						return Boolean(ally && ally.isIn() && event.player === ally);
					},
					check(event, player) {
						return get.attitude(player, event.player) > 0;
					},
					logTarget: "player",
					prompt2() {
						return "发动一次【疑城】并复原你的武将牌";
					},
					async content(event, trigger, player) {
						await player.draw(2);
						const nonEquips = player.getCards("he", c => get.type(c) !== "equip");
						if (nonEquips.length) {
							const { bool, cards } = (await player
								.chooseCard({
									prompt: "疑城：将任意张非装备牌暗置于你的武将牌前",
									position: "he",
									selectCard: [1, nonEquips.length],
									filterCard(card) {
										return get.type(card) !== "equip";
									},
									ai(card) {
										if (["sha", "juedou", "guohe", "shunshou", "nanman", "wanjian"].includes(card.name)) {
											return 8;
										}
										return 4 - get.value(card);
									},
								})
								.forResult()) ?? {};
							if (bool && cards?.length) {
								await player.addToExpansion({
									cards,
									source: player,
									animate: "give",
									gaintag: ["diy_jbhc_yicheng"],
									toUnderneath: true,
								});
							}
						}
						if (player.isTurnedOver()) {
							await player.turnOver(false);
						}
					},
				},
				roundEnd: {
					trigger: {
						global: "roundEnd",
					},
					forced: true,
					filter(event, player) {
						return !player.isTurnedOver() && player.getExpansions("diy_jbhc_yicheng").length > 0;
					},
					async content(event, trigger, player) {
						const exps = player.getExpansions("diy_jbhc_yicheng");
						if (exps.length) {
							await player.loseToDiscardpile({ cards: exps });
						}
					},
				},
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_jbhc_yicheng: {
			audio: "repojun",
			marktext: "疑",
			derivation: ["repojun"],
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile({ cards });
				}
			},
			group: [
				"diy_jbhc_yicheng_store",
				"diy_jbhc_yicheng_track",
				"diy_jbhc_yicheng_match",
				"diy_jbhc_yicheng_punish",
				"diy_jbhc_yicheng_clear",
			],
			subSkill: {
				store: {
					audio: "repojun",
					trigger: {
						global: "roundStart",
						player: "phaseDiscardBegin",
					},
					check() {
						return true;
					},
					prompt2: "摸两张牌，然后将任意张非装备牌暗置于武将牌前",
					async content(event, trigger, player) {
						await player.draw(2);
						const nonEquips = player.getCards("he", c => get.type(c) !== "equip");
						if (nonEquips.length) {
							const { bool, cards } = (await player
								.chooseCard({
									prompt: "疑城：将任意张非装备牌暗置于你的武将牌前",
									position: "he",
									selectCard: [1, nonEquips.length],
									filterCard(card) {
										return get.type(card) !== "equip";
									},
									ai(card) {
										if (["sha", "juedou", "guohe", "shunshou", "nanman", "wanjian"].includes(card.name)) {
											return 8;
										}
										return 4 - get.value(card);
									},
								})
								.forResult()) ?? {};
							if (bool && cards?.length) {
								await player.addToExpansion({
									cards,
									source: player,
									animate: "give",
									gaintag: ["diy_jbhc_yicheng"],
									toUnderneath: true,
								});
							}
						}
					},
				},
				track: {
					trigger: {
						global: "useCardToPlayered",
					},
					silent: true,
					filter(event, player) {
						if (event.player === player || !event.player.isIn()) {
							return false;
						}
						const ally: Player | undefined = player.storage.diy_jbhc_xiebei;
						return event.target === player || event.target === ally;
					},
					async content(event, trigger) {
						trigger.player.storage.diy_jbhc_yicheng_targeted = true;
					},
				},
				match: {
					audio: "repojun",
					trigger: {
						global: "useCardToPlayered",
					},
					forced: true,
					filter(event, player) {
						if (event.player === player || !event.player.isIn()) {
							return false;
						}
						const ally: Player | undefined = player.storage.diy_jbhc_xiebei;
						if (event.target !== player && event.target !== ally) {
							return false;
						}
						return player.getExpansions("diy_jbhc_yicheng").some(c => c.name === event.card.name);
					},
					async content(event, trigger, player) {
						const same = player.getExpansions("diy_jbhc_yicheng").find(c => c.name === trigger.card.name);
						if (!same) {
							return;
						}
						trigger.player.storage.diy_jbhc_yicheng_hit = true;
						await player.loseToDiscardpile({ cards: [same] });
						await player.draw(2);
					},
				},
				punish: {
					audio: "repojun",
					trigger: {
						global: "phaseEnd",
					},
					filter(event, player) {
						if (event.player === player || !event.player.isIn()) {
							return false;
						}
						if (!event.player.storage.diy_jbhc_yicheng_targeted || event.player.storage.diy_jbhc_yicheng_hit) {
							return false;
						}
						return player.canUse({ name: "sha", isCard: true }, event.player, false);
					},
					logTarget: "player",
					check(event, player) {
						return get.attitude(player, event.player) < 0 && get.effect(event.player, { name: "sha", isCard: true }, player, player) > 0;
					},
					prompt2(event) {
						return `翻面并视为对${get.translation(event.player)}使用一张附带界【破军】的【杀】`;
					},
					async content(event, trigger, player) {
						await player.turnOver();
						if (!player.isIn() || !trigger.player.isIn()) {
							return;
						}
						const hadPojun = player.hasSkill("repojun");
						if (!hadPojun) {
							player.addTempSkill("repojun", "useCardAfter");
						}
						await player.useCard({
							card: { name: "sha", isCard: true },
							targets: [trigger.player],
							addCount: false,
						});
						if (!hadPojun && player.hasSkill("repojun")) {
							player.removeSkill("repojun");
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger) {
						delete trigger.player.storage.diy_jbhc_yicheng_hit;
						delete trigger.player.storage.diy_jbhc_yicheng_targeted;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 太史慈 =================
		diy_jbhc_tianyi: {
			audio: "tianyi",
			enable: "phaseUse",
			usable: 2,
			group: ["diy_jbhc_tianyi_clear"],
			filter(event, player) {
				if (player.countCards("h") === 0) {
					return false;
				}
				const used: Player[] = player.storage.diy_jbhc_tianyi_targets ?? [];
				return game.hasPlayer(target => target !== player && target.countCards("he") > 0 && !used.includes(target));
			},
			filterTarget(card, player, target) {
				const used: Player[] = player.storage.diy_jbhc_tianyi_targets ?? [];
				return target !== player && target.countCards("he") > 0 && !used.includes(target);
			},
			async content(event, trigger, player) {
				const target = event.target;
				if (!Array.isArray(player.storage.diy_jbhc_tianyi_targets)) {
					player.storage.diy_jbhc_tianyi_targets = [];
				}
				player.storage.diy_jbhc_tianyi_targets.add(target);

				const res =
					(await player
						.chooseToCompare(target, card => {
							const p = get.player();
							const effNum = card.name === "sha" ? 13 : get.number(card, p) || 0;
							// 优先拿【杀】（视为K=13）或高点数非救命牌拼赢打双目标【杀】
							const savePenalty = (card.name === "tao" || card.name === "jiu") && p.isDamaged() ? -8 : 0;
							return effNum * 2 - get.value(card, p) * 0.4 + savePenalty;
						})
						.forResult()) ?? {};
				if (!res || res.cancelled) {
					return;
				}
				// 切换双形态立绘：拼点赢切双戟，没赢切挽弓
				const avatarImg = res.bool
					? "extension/reconstruct_sgs/image/character/diy_jbhc_taishici.webp"
					: "extension/reconstruct_sgs/image/character/diy_jbhc_taishici_bow.webp";
				game.broadcastAll(
					(p, img) => {
						try {
							if (p.name === "diy_jbhc_taishici" && p.node?.avatar) {
								p.smoothAvatar?.(false);
								p.node.avatar.setBackgroundImage(img);
							} else if (p.name2 === "diy_jbhc_taishici" && p.node?.avatar2) {
								p.smoothAvatar?.(true);
								p.node.avatar2.setBackgroundImage(img);
							}
						} catch {}
					},
					player,
					avatarImg
				);

				if (res.bool) {
					const c1: Card | undefined = res.player ?? res.card1;
					if (c1 && ["o", "d"].includes(get.position(c1, true)) && player.isIn()) {
						const vcard = {
							name: "sha",
							suit: get.suit(c1),
							number: get.number(c1),
							isCard: true,
							diy_tianyi_sha: true,
						};
						const validTargets = game.filterPlayer(t => t !== player && lib.filter.targetEnabled2(vcard, player, t));
						if (validTargets.length) {
							const tRes =
								(await player
									.chooseTarget({
										prompt: `天义：你可以将${get.translation(c1)}当无距离次数限制的【杀】对至多两名角色使用`,
										selectTarget: [1, Math.min(2, validTargets.length)],
										filterTarget(card, player, t) {
											return validTargets.includes(t);
										},
										ai(t) {
											const eff = get.effect(t, vcard, player, player);
											// 拼赢后尽量打满双目标覆盖率，对敌方给予额外正向加权
											return eff + (get.attitude(player, t) < 0 && eff > 0 ? 2.5 : 0);
										},
									})
									.forResult()) ?? {};
							if (tRes.bool && tRes.targets?.length) {
								await player.useCard({
									card: vcard,
									cards: [c1],
									targets: tRes.targets.sortBySeat(player),
									addCount: false,
								});
							}
						}
					}
				} else {
					const c2: Card | undefined = res.target ?? res.card2;
					if (c2 && ["o", "d"].includes(get.position(c2, true)) && player.isIn()) {
						await player.gain({
							cards: [c2],
							animate: "gain2",
						});
					}
					if (player.isIn()) {
						player.addTempSkill("diy_jbhc_tianyi_banSha", "phaseAfter");
					}
				}
			},
			subSkill: {
				banSha: {
					charlotte: true,
					mark: true,
					marktext: "义",
					intro: {
						content: "本回合不能使用手牌中的【杀】",
					},
					mod: {
						cardEnabled(card) {
							if (card.name !== "sha") {
								return;
							}
							if (card.diy_tianyi_sha || get.event().skill === "diy_jbhc_tianyi") {
								return;
							}
							const cards: Card[] = Array.isArray(card.cards) && card.cards.length ? card.cards : [card];
							if (cards.some(c => get.position(c) === "h")) {
								return false;
							}
						},
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_jbhc_tianyi_targets = [];
					},
				},
			},
			ai: {
				order(item, player) {
					// 高胜算爆发（手里有 >=11 点高点牌或【杀】视为K=13，且有输出牌或双敌方目标）优先于普通【杀】发动拼赢打双指爆发；
					// 低胜算/没大点降到普通【杀】(3.0) 之后，先打完手牌【杀】再拼点，就算拼输封手牌杀也不亏！
					const myCards = player.getCards("h");
					const maxNum = Math.max(...myCards.map((c: Card) => (c.name === "sha" ? 13 : get.number(c, player) || 0)), 0);
					const hasOffense = player.hasCards("h", c => c.name === "sha" || get.tag(c, "damage") > 0);
					const enemyCount = game.countPlayer(t => t !== player && get.attitude(player, t) < 0);
					if (maxNum >= 11 && (hasOffense || enemyCount >= 2)) {
						return 7.5;
					}
					return 1.8;
				},
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						const myCards = player.getCards("h");
						const maxNum = Math.max(...myCards.map((c: Card) => (c.name === "sha" ? 13 : get.number(c, player) || 0)), 0);
						const hasHandSha = player.hasCards("h", "sha");
						const hasGoodEquip = target.hasCards("e", c => get.value(c, target) >= 6.0);
						// 高胜算（>=11点或有杀视为K=13）：积极拼赢打双目标【杀】
						if (maxNum >= 11) {
							const lowHandBonus = Math.max(0, 3 - target.countCards("h")) * 0.5;
							return -3.2 - lowHandBonus;
						}
						// 已打完手牌【杀】或手牌无【杀】（先杀后拼阶段）：哪怕拼输封手牌杀也不亏，积极拼点消耗敌方手牌/顺装备
						if (!hasHandSha) {
							if (hasGoodEquip) {
								return -2.2;
							}
							if (maxNum >= 8 || target.countCards("h") <= 2) {
								return -1.6;
							}
						}
						return 0;
					},
				},
				threaten: 1.9,
			},
		},
		diy_jbhc_hanzhan: {
			audio: "hanzhan",
			mod: {
				cardnumber(card) {
					if (card.name === "sha") {
						return 13;
					}
				},
			},
			group: ["diy_jbhc_hanzhan_compare", "diy_jbhc_hanzhan_pick"],
			subSkill: {
				compare: {
					trigger: {
						player: "compare",
						target: "compare",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						const myCard = event.player === player ? event.card1 : event.card2;
						return Boolean(myCard && myCard.name === "sha");
					},
					async content(event, trigger, player) {
						if (trigger.player === player && trigger.card1?.name === "sha") {
							trigger.num1 = 13;
						} else if (trigger.target === player && trigger.card2?.name === "sha") {
							trigger.num2 = 13;
						}
					},
				},
				pick: {
					audio: "hanzhan",
					trigger: {
						player: "chooseToCompareBefore",
						target: "chooseToCompareBefore",
					},
					filter(event, player) {
						const opponent = event.player === player ? event.target : event.player;
						if (get.itemtype(opponent) !== "player") {
							return false;
						}
						if (event.fixedResult?.[opponent.playerid]) {
							return false;
						}
						return opponent.countCards("he") > 0;
					},
					async cost(event, trigger, player) {
						const opponent = trigger.player === player ? trigger.target : trigger.player;
						const mustPick = opponent.countCards("h") === 0;
						const myCards = player.getCards("h");
						const maxMyNum = Math.max(...myCards.map((c: Card) => (c.name === "sha" ? 13 : get.number(c) || 0)), 0);
						const minMyNum = Math.min(...myCards.map((c: Card) => (c.name === "sha" ? 13 : get.number(c) || 13)), 13);
						const res = await player
							.choosePlayerCard({
								target: opponent,
								position: "he",
								forced: mustPick,
								prompt: mustPick
									? `酣战：${get.translation(opponent)}无手牌，请选择其装备区一张牌作为其拼点牌`
									: `酣战：你可以选择${get.translation(opponent)}手牌区或装备区的一张牌作为其拼点牌`,
								ai(button) {
									const c: Card = button.link;
									const pos = get.position(c);
									if (pos === "e") {
										const n = get.number(c) || 7;
										// 若己方有高点/杀想拼赢，挑对方小点数装备；若对方有高价值大点装备且己方有小点牌可控输顺走
										if (maxMyNum > n) {
											return 20 - n + get.value(c, opponent) * 0.5;
										}
										if (minMyNum < n && get.value(c, opponent) >= 6) {
											return 15 + get.value(c, opponent);
										}
										return 10 - n;
									}
									return 8;
								},
							})
							.forResult();
						event.result = {
							bool: Boolean(res?.bool && res.cards?.length),
							cards: res?.cards?.slice() ?? [],
							cost_data: opponent,
						};
					},
					async content(event, trigger, player) {
						const opponent: Player = event.cost_data;
						const picked: Card | undefined = event.cards?.[0];
						if (!opponent || !picked) {
							return;
						}
						trigger.fixedResult ??= {};
						trigger.fixedResult[opponent.playerid] = picked;
						game.log(player, "发动【酣战】，指定了", opponent, "的拼点牌");
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		// ================= 孙坚 =================
		diy_zhenhun: {
			audio: "yinghun",
			group: ["diy_zhenhun_round", "diy_zhenhun_redirect", "diy_zhenhun_draw", "diy_zhenhun_cleanup"],
			subSkill: {
				round: {
					audio: "yinghun",
					trigger: {
						global: "roundStart",
					},
					direct: true,
					async content(event, trigger, player) {
						const oldTarget: Player | undefined = player.storage.diy_zhenhun_target;
						if (oldTarget) {
							oldTarget.removeTip?.("diy_zhenhun");
							delete player.storage.diy_zhenhun_target;
						}
						if (!game.hasPlayer(p => p !== player)) {
							return;
						}
						const lowHpNoHeal =
							player.hp <= 1 && !player.hasCards("h", c => c.name === "tao" || c.name === "jiu");
						const { bool, targets } =
							(await player
								.chooseTarget({
									prompt: "镇魂：你可以选择一名其他角色，本轮内其每回合首次受到伤害改为由你承受",
									filterTarget: lib.filter.notMe,
									ai(target) {
										if (lowHpNoHeal) {
											return 0;
										}
										const att = get.attitude(player, target);
										if (att <= 0) {
											return 0;
										}
										return att + (5 - Math.min(5, target.hp)) * 2 + (5 - Math.min(5, target.maxHp));
									},
								})
								.forResult()) ?? {};
						if (bool && targets?.length) {
							const target = targets[0];
							player.logSkill("diy_zhenhun", target);
							player.storage.diy_zhenhun_target = target;
							target.addTip?.("diy_zhenhun", "镇魂");
						}
					},
				},
				redirect: {
					audio: "yinghun",
					trigger: {
						global: "damageBefore",
					},
					forced: true,
					filter(event, player) {
						if (!player.isAlive() || event.num <= 0 || event._diyZhenhunRedirect) {
							return false;
						}
						if (player.hasSkill("diy_zhenhun_redirected")) {
							return false;
						}
						return event.player === player.storage.diy_zhenhun_target;
					},
					async content(event, trigger, player) {
						player.addTempSkill("diy_zhenhun_redirected");
						trigger.cancel();
						game.log(player, "发动【镇魂】，替", trigger.player, "承受了本次伤害");
						const next = player.damage(trigger.num, trigger.nature, trigger.source, trigger.card);
						next._diyZhenhunRedirect = true;
						await next;
					},
				},
				draw: {
					audio: "yinghun",
					trigger: {
						player: "damageEnd",
					},
					usable: 1,
					forced: true,
					filter(event, player) {
						return player.countCards("h") < player.maxHp;
					},
					async content(event, trigger, player) {
						const diff = player.maxHp - player.countCards("h");
						if (diff > 0) {
							await player.draw(diff);
						}
					},
				},
				cleanup: {
					trigger: {
						player: "dieAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						const oldTarget: Player | undefined = player.storage.diy_zhenhun_target;
						if (oldTarget) {
							oldTarget.removeTip?.("diy_zhenhun");
							delete player.storage.diy_zhenhun_target;
						}
					},
				},
			},
			ai: {
				maixie: true,
				threaten: 1.7,
			},
		},
		diy_zhenhun_redirected: {
			charlotte: true,
		},
		diy_wulie: {
			audio: "polu",
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			filter(event, player) {
				return player.isDamaged();
			},
			check() {
				return true;
			},
			prompt2(event, player) {
				return `依次执行前${Math.min(4, player.getDamagedHp())}项效果`;
			},
			async content(event, trigger, player) {
				const x = player.getDamagedHp();
				if (x >= 1) {
					player.addTempSkill("diy_wulie_sha");
				}
				if (x >= 2 && player.isIn()) {
					await player.draw(2);
				}
				if (x >= 3 && player.isIn() && game.hasPlayer(p => p !== player)) {
					const { bool, targets } =
						(await player
							.chooseTarget({
								prompt: `武烈（英魂）：选择一名其他角色，令其摸${x}弃1或摸1弃${x}`,
								filterTarget: lib.filter.notMe,
								ai(target) {
									const att = get.attitude(player, target);
									if (att > 0) {
										return att + x * 1.5;
									}
									if (att < 0) {
										return -att + Math.min(x, target.countCards("he")) * 1.6;
									}
									return 0;
								},
							})
							.forResult()) ?? {};
					if (bool && targets?.length) {
						const target = targets[0];
						const optDraw = `摸${x}弃1`;
						const optDiscard = `摸1弃${x}`;
						const { control } =
							(await player
								.chooseControl([optDraw, optDiscard])
								.set("prompt", `武烈（英魂）：对${get.translation(target)}选择一项`)
								.set("ai", () => (get.attitude(player, target) > 0 ? optDraw : optDiscard))
								.forResult()) ?? {};
						if (control === optDraw) {
							await target.draw(x);
							if (target.isIn() && target.countDiscardableCards(target, "he") > 0) {
								await target.chooseToDiscard("he", 1, true);
							}
						} else if (control === optDiscard) {
							await target.draw(1);
							if (target.isIn() && target.countDiscardableCards(target, "he") > 0) {
								await target.chooseToDiscard("he", x, true);
							}
						}
					}
				}
				if (x >= 4 && player.isIn()) {
					await player.recover(1);
					player.addTempSkill("diy_wulie_direct");
				}
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_wulie_sha: {
			charlotte: true,
			mod: {
				cardUsable(card, player, num) {
					if (card.name === "sha") {
						return num + 1;
					}
				},
			},
		},
		diy_wulie_direct: {
			charlotte: true,
			mark: true,
			marktext: "烈",
			intro: {
				content: "本回合你使用的牌无法被响应",
			},
			trigger: {
				player: "useCard",
			},
			forced: true,
			async content(event, trigger) {
				trigger.directHit.addArray(game.filterPlayer());
			},
		},

		// ================= 孙尚香 =================
		diy_zhenlie: {
			audio: "xiaoji",
			locked: true,
			forced: true,
			trigger: {
				target: "useCardToTargeted",
			},
			group: ["diy_zhenlie_clear"],
			filter(event, player) {
				const cardType = get.type(event.card, "trick");
				if (!cardType) {
					return false;
				}
				const used: string[] = Array.isArray(player.storage.diy_zhenlie_types) ? player.storage.diy_zhenlie_types : [];
				if (used.includes(cardType)) {
					return false;
				}
				const hasCards = player.countCards("he", c => get.type(c, "trick") === cardType) > 0;
				const hasSlot = [1, 2, 3, 4, 5].some(i => !player.isDisabled(i));
				return hasCards || hasSlot;
			},
			async content(event, trigger, player) {
				const cardType = get.type(trigger.card, "trick");
				if (!Array.isArray(player.storage.diy_zhenlie_types)) {
					player.storage.diy_zhenlie_types = [];
				}
				player.storage.diy_zhenlie_types.add(cardType);

				const recastCards = player.getCards("he", c => get.type(c, "trick") === cardType);
				const availSlots = [1, 2, 3, 4, 5].filter(i => !player.isDisabled(i));
				if (!recastCards.length && !availSlots.length) {
					return;
				}

				const optRecast = `重铸所有${get.translation(cardType)}牌（${recastCards.length}张）`;
				const optDisable = "废除一个装备栏";
				const optBoth = "两项均执行（回复1点体力）";

				let doRecast = false;
				let doDisable = false;
				if (recastCards.length > 0 && availSlots.length > 0) {
					const hasCoreKeep = recastCards.some(
						c => ((c.name === "tao" || c.name === "jiu") && player.hp <= 2) || c.name === "wuxie"
					);
					const avgVal = recastCards.reduce((s, c) => s + get.value(c, player), 0) / recastCards.length;
					const res =
						(await player
							.chooseControl([optRecast, optDisable, optBoth])
							.set("prompt", "贞烈：锁定技，请选择至少一项执行")
							.set("ai", () => {
								if (player.isDamaged()) {
									return optBoth;
								}
								if (hasCoreKeep || avgVal >= 6.5) {
									return optDisable;
								}
								return optRecast;
							})
							.forResult()) ?? {};
					if (res.control === optBoth) {
						doRecast = true;
						doDisable = true;
					} else if (res.control === optDisable) {
						doDisable = true;
					} else {
						doRecast = true;
					}
				} else if (recastCards.length > 0) {
					doRecast = true;
				} else {
					doDisable = true;
				}

				let recasted = false;
				let disabled = false;
				if (doRecast && player.isIn()) {
					const curCards = player.getCards("he", c => get.type(c, "trick") === cardType);
					if (curCards.length) {
						await player.recast(curCards);
						recasted = true;
					}
				}
				if (doDisable && player.isIn()) {
					const curSlots = [1, 2, 3, 4, 5].filter(i => !player.isDisabled(i));
					if (curSlots.length) {
						const slotControls = curSlots.map(i => `equip${i}`);
						let chosen = slotControls[0];
						if (slotControls.length > 1) {
							const sRes =
								(await player
									.chooseControl(slotControls)
									.set("prompt", "贞烈：选择废除一个装备栏")
									.set("ai", () => {
										// 若血量健康且想触发【飒然】卖血摸3，优先废除有装备的栏位；否则优先废除空闲防御马/宝物栏
										if (player.hp >= 2) {
											const equipped = slotControls.find(s => player.getEquips(s).length > 0);
											if (equipped) {
												return equipped;
											}
										}
										const emptyOrder = ["equip5", "equip3", "equip4", "equip1", "equip2"];
										for (const s of emptyOrder) {
											if (slotControls.includes(s) && player.getEquips(s).length === 0) {
												return s;
											}
										}
										return slotControls[0];
									})
									.forResult()) ?? {};
							if (sRes.control && slotControls.includes(sRes.control)) {
								chosen = sRes.control;
							}
						}
						await player.disableEquip(Number(chosen.replace("equip", "")));
						disabled = true;
					}
				}
				if (recasted && disabled && player.isIn() && player.isDamaged()) {
					await player.recover(1);
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseEnd",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_zhenlie_types = [];
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_saran: {
			audio: "xiaoji",
			group: ["diy_saran_damage", "diy_saran_equip"],
			subSkill: {
				damage: {
					audio: "diy_saran",
					trigger: {
						source: "damageSource",
						player: "damageEnd",
					},
					filter(event, player) {
						return [1, 2, 3, 4, 5].some(i => player.isDisabled(i));
					},
					check() {
						return true;
					},
					prompt2: "飒然：你可以恢复一个已废除的装备栏",
					async content(event, trigger, player) {
						const disabledSlots = [1, 2, 3, 4, 5].filter(i => player.isDisabled(i));
						if (!disabledSlots.length) {
							return;
						}
						const controls = disabledSlots.map(i => `equip${i}`);
						let chosen = controls[0];
						if (controls.length > 1) {
							const res =
								(await player
									.chooseControl(controls)
									.set("prompt", "飒然：选择恢复一个已废除的装备栏")
									.set("ai", () => {
										const order = ["equip1", "equip2", "equip4", "equip3", "equip5"];
										for (const s of order) {
											if (controls.includes(s)) {
												return s;
											}
										}
										return controls[0];
									})
									.forResult()) ?? {};
							if (res.control && controls.includes(res.control)) {
								chosen = res.control;
							}
						}
						await player.enableEquip(Number(chosen.replace("equip", "")));
					},
				},
				equip: {
					audio: "diy_saran",
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "gainAfter", "addJudgeAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					filter(event, player) {
						// 仅当装备牌离开装备区时触发（兼容移动木牛流马/顺手/过拆/替换/废除装备栏等全部离区路径）
						return (event.getl?.(player)?.es?.length ?? 0) > 0;
					},
					check(event, player) {
						// 1 血且无桃酒时严禁自杀发动；>= 2 血或有自救牌时积极发动卖血摸 3
						if (player.hp <= 1 && !player.hasCards("h", c => c.name === "tao" || c.name === "jiu")) {
							return false;
						}
						return true;
					},
					prompt2: "飒然：装备区里的牌离开装备区，你可以失去1点体力并摸三张牌",
					async content(event, trigger, player) {
						await player.loseHp(1);
						if (player.isIn()) {
							await player.draw(3);
						}
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
	},
	translate: {
		diy_jbhc_mou_xusheng: "谋徐盛",
		diy_jbhc_taishici: "太史慈",
		diy_jbhc_sunjian: "孙坚",
		diy_jbhc_sunshangxiang: "孙尚香",
		diy_zhenlie: "贞烈",
		diy_zhenlie_info:
			"锁定技，每回合当你首次成为每种类型牌的目标时，你选择至少一项：1.重铸你区域内所有该类型的牌（手牌与装备区）；2.废除一个装备栏。若两项均执行，你回复1点体力。",
		diy_saran: "飒然",
		diy_saran_damage: "飒然",
		diy_saran_equip: "飒然",
		diy_saran_info: "当你造成或受到伤害后，你可以恢复一个装备栏；当装备牌离开你的装备区后，你可以失去1点体力并摸三张牌。",
		diy_zhenhun: "镇魂",
		diy_zhenhun_round: "镇魂",
		diy_zhenhun_redirect: "镇魂",
		diy_zhenhun_draw: "镇魂",
		diy_zhenhun_info:
			"每轮开始时，你可以选择一名其他角色，本轮内该角色每回合第一次受到伤害改为由你承受。每回合限一次，你受到伤害后，将手牌补至体力上限。",
		diy_wulie: "武烈",
		diy_wulie_direct: "武烈",
		diy_wulie_info:
			"准备阶段，若你已受伤，你可以依次执行前X项（X为你已损失的体力值）：①本回合使用【杀】的次数+1；②摸两张牌；③发动一次【英魂】；④回复1点体力且本回合使用牌无法被响应。",
		diy_jbhc_tianyi: "天义",
		diy_jbhc_tianyi_banSha: "天义（禁手牌杀）",
		diy_jbhc_tianyi_info:
			"出牌阶段限两次，你可以与一名本回合未选择过的角色拼点：若你赢，你可以将你的拼点牌当一张无距离和次数限制且可额外指定一个目标的【杀】使用；若你没赢，你获得其拼点牌，且你本回合不能使用手牌中的【杀】。",
		diy_jbhc_hanzhan: "酣战",
		diy_jbhc_hanzhan_info: "你的【杀】点数视为K；你拼点时，你可以选择对方手牌区或装备区里的一张牌作为其拼点牌。",
		diy_jbhc_xiebei: "偕备",
		diy_jbhc_xiebei_info:
			"游戏开始时，你可以选择一名其他角色。每回合限一次，当其进入弃牌阶段开始时，你可以发动一次【疑城】并复原你的武将牌。每轮结束时，若你正面朝上，弃置你武将牌前的所有牌。",
		diy_jbhc_yicheng: "疑城",
		diy_jbhc_yicheng_info:
			"每轮开始或你的弃牌阶段开始时，你可以摸两张牌，然后将任意张非装备牌暗置于你的武将牌前。其他角色使用牌指定你或【偕备】角色为目标时，若你武将牌上有同名牌，你移去一张同名牌并摸两张牌；若该其他角色本回合对你或【偕备】角色使用过牌但未使用你武将牌上有的同名牌，本回合结束时你可以翻面并视为对其使用一张【杀】，且此【杀】结算期间你视为拥有界徐盛版【破军】。",
	},
};

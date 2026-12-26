import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

function isDezhengCard(card: Card, player: Player): boolean {
	const type = get.type(card);
	if (type !== "basic" && type !== "trick") {
		return false;
	}
	const info = get.info(card);
	if (!info || !info.enable) {
		return false;
	}
	if (card.name === "tao" && !player.isDamaged()) {
		return false;
	}
	const vCard = {
		name: card.name,
		nature: card.nature,
		suit: get.suit(card, player),
		number: get.number(card, player),
		isCard: true,
	};
	return Boolean(player.hasUseTarget(vCard, false, false));
}

function getZoneCounts(player: Player): { h: number; e: number; j: number } {
	return {
		h: player.countCards("h"),
		e: player.countCards("e"),
		j: player.countCards("j"),
	};
}

export const xjyhPack: PackBundle = {
	sortKey: "reconstruct_sgs_xjyh",
	sortName: "西晋英华",
	character: {
		diy_xjyh_limi: {
			sex: "male",
			group: "jin",
			hp: 3,
			skills: ["diy_chenqing", "diy_xiaoshan", "diy_jinjie"],
			img: "extension/reconstruct_sgs/image/character/diy_xjyh_limi.webp",
		},
		diy_xjyh_zhanghua: {
			sex: "male",
			group: "jin",
			hp: 4,
			skills: ["diy_xuanjian", "diy_zhiyuan"],
			img: "extension/reconstruct_sgs/image/character/diy_xjyh_zhanghua.webp",
		},
		diy_xjyh_yanghu: {
			sex: "male",
			group: "jin",
			hp: 4,
			skills: ["diy_xjyh_qingqiu", "diy_xjyh_dezheng"],
			img: "extension/reconstruct_sgs/image/character/diy_xjyh_yanghu.webp",
		},
	},
	characterTitle: {
		diy_xjyh_limi: "陈情陨首",
		diy_xjyh_zhanghua: "剑气冲斗",
		diy_xjyh_yanghu: "轻裘缓带",
	},
	card: {
		diy_xjyh_dezheng_trick: {
			type: "delay",
			enable: false,
			image: "card/lebu",
			filterTarget() {
				return true;
			},
			judge(card) {
				const delayCard = _status.event?.getParent()?.card;
				const origColor = delayCard ? get.color(delayCard) : "red";
				return get.color(card) === origColor ? 2 : 0;
			},
			judge2(result) {
				return result.bool === true;
			},
			async effect(event, trigger, player, result) {
				const origCard = event.cards?.[0] || event.card?.cards?.[0];
				const origColor = origCard ? get.color(origCard) : get.color(event.card);
				const jCard = result?.card;
				if (!jCard || !player.isIn()) {
					return;
				}
				if (get.color(jCard) === origColor) {
					if (!origCard) {
						return;
					}
					const vCard = {
						name: origCard.name,
						nature: origCard.nature,
						isCard: true,
					};
					// 满血判【桃】等此时已不满足使用条件的情况直接失效
					if (vCard.name === "tao" && !player.isDamaged()) {
						game.log(player, "的【德政】", origCard, "不满足使用条件，结算失效");
						return;
					}
					if (player.hasUseTarget(vCard, false, false)) {
						await player.chooseUseTarget(vCard, false, "nodistance");
					}
				} else if (get.position(jCard, true) === "d" || get.position(jCard, true) === "o") {
					await player.gain(jCard, "gain2");
				}
			},
		},
	},
	skill: {
		diy_chenqing: {
			audio: "jizhi",
			usable: 1,
			trigger: {
				target: "useCardToTarget",
			},
			group: ["diy_chenqing_clear"],
			filter(event, player) {
				if (player.storage.diy_chenqing_invalid) {
					return false;
				}
				return event.card.name === "sha" || get.type(event.card) === "trick";
			},
			check(event, player) {
				if (event.player === player) {
					return player.countCards("h") < player.getHandcardLimit();
				}
				return get.effect(player, event.card, event.player, player) <= 0 || player.countCards("h") < player.getHandcardLimit();
			},
			prompt2(event, player) {
				const nextX = (player.storage.diy_chenqing_times ?? 0) + 1;
				return `将手牌补至手牌上限并弃置至少${nextX}张牌，展示手牌：无【杀】则取消此目标并摸一张牌；无【闪】则重置此技能`;
			},
			async content(event, trigger, player) {
				const x = (player.storage.diy_chenqing_times ?? 0) + 1;
				player.storage.diy_chenqing_times = x;
				const diff = player.getHandcardLimit() - player.countCards("h");
				if (diff > 0) {
					await player.draw(diff);
				}
				if (player.countDiscardableCards(player, "he") < x) {
					player.storage.diy_chenqing_invalid = true;
					game.log(player, "可弃置牌不足，【陈情】本回合失效");
					return;
				}
				await player.chooseToDiscard({
					prompt: `陈情：弃置至少${x}张牌（仅限手牌与装备区）`,
					position: "he",
					selectCard: [x, Infinity],
					forced: true,
					ai(card) {
						// AI 优先弃置【杀】和【闪】，以同时触发取消目标+重置次数
						if (card.name === "sha" || card.name === "shan") {
							return 15 - get.value(card);
						}
						if (ui.selected.cards.length >= x) {
							return 0;
						}
						return 6 - get.value(card);
					},
				});
				if (!player.isIn()) {
					return;
				}
				await player.showHandcards(`${get.translation(player)}发动【陈情】展示了所有手牌`);
				if (!player.hasCards("h", "sha")) {
					const evt = trigger.getParent();
					if (evt && Array.isArray(evt.targets)) {
						evt.targets.remove(player);
						if (Array.isArray(evt.triggeredTargets2)) {
							evt.triggeredTargets2.remove(player);
						}
						game.log(trigger.card, "对", player, "取消了目标");
					}
					await player.draw(1);
				}
				if (!player.hasCards("h", "shan")) {
					if (player.storage.counttrigger && player.storage.counttrigger.diy_chenqing) {
						delete player.storage.counttrigger.diy_chenqing;
					}
					const stat = player.getStat("skill");
					if (stat && stat.diy_chenqing) {
						delete stat.diy_chenqing;
					}
					game.log(player, "手牌中没有【闪】，重置了【陈情】");
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_chenqing_times = 0;
						player.storage.diy_chenqing_invalid = false;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_xiaoshan: {
			audio: "rende",
			forced: true,
			marktext: "敕",
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			mod: {
				maxHandcard(player, num) {
					return num + (player.storage.diy_xiaoshan_maxhand ?? 0);
				},
			},
			group: ["diy_xiaoshan_gain", "diy_xiaoshan_end"],
			subSkill: {
				gain: {
					trigger: {
						player: "gainAfter",
					},
					silent: true,
					filter(event, player) {
						const phaseDraw = event.getParent("phaseDraw");
						if (phaseDraw && phaseDraw.player === player) {
							return false;
						}
						return Boolean(event.cards?.length);
					},
					async content(event, trigger, player) {
						if (!Array.isArray(player.storage.diy_xiaoshan_gained)) {
							player.storage.diy_xiaoshan_gained = [];
						}
						player.storage.diy_xiaoshan_gained.addArray(trigger.cards);
					},
				},
				end: {
					audio: "rende",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					firstDo: true,
					filter(event, player) {
						const gained: Card[] = player.storage.diy_xiaoshan_gained ?? [];
						const inHand = gained.filter(c => player.getCards("h").includes(c));
						return inHand.length > 0;
					},
					async content(event, trigger, player) {
						const gained: Card[] = player.storage.diy_xiaoshan_gained ?? [];
						player.storage.diy_xiaoshan_gained = [];
						const inHand = gained.filter(c => player.getCards("h").includes(c));
						if (!inHand.length) {
							return;
						}
						let chosen: Card[] = inHand.slice();
						if (inHand.length > 1) {
							const curChi = player.getExpansions("diy_chi").length;
							const needForAwaken = Math.max(1, 6 - curChi);
							const res = await player
								.chooseCard({
									prompt: "孝赡：将本回合摸牌阶段外获得的至少一张手牌置于武将牌前作为“敕”（每张令手牌上限永久+1）",
									position: "h",
									selectCard: [1, inHand.length],
									forced: true,
									filterCard(card) {
										return inHand.includes(card);
									},
									ai(card) {
										// 尚未凑够 6 张“敕”时优先多贴冲觉醒，但尽量保留桃/无懈保命；凑够后保留高价值手牌
										const selected = ui.selected.cards.length;
										if (card.name === "tao" || card.name === "wuxie") {
											return selected >= 1 ? 0 : 1;
										}
										if (selected < needForAwaken) {
											return 9 - get.value(card);
										}
										return 4 - get.value(card);
									},
								})
								.forResult();
							if (res?.bool && res.cards?.length) {
								chosen = res.cards.slice();
							}
						}
						await player.addToExpansion({
							cards: chosen,
							source: player,
							animate: "give",
							gaintag: ["diy_chi"],
						});
						player.storage.diy_xiaoshan_maxhand = (player.storage.diy_xiaoshan_maxhand ?? 0) + chosen.length;
						game.log(player, `将${chosen.length}张牌置于武将牌前作为“敕”，手牌上限永久+${chosen.length}`);
					},
				},
			},
			ai: {
				threaten: 1.6,
			},
		},
		diy_jinjie: {
			audio: "drlt_poshi",
			juexingji: true,
			forced: true,
			skillAnimation: true,
			animationColor: "wood",
			unique: true,
			derivation: ["diy_yunshou", "diy_xiaoshan_ex"],
			trigger: {
				global: "phaseEnd",
			},
			filter(event, player) {
				return player.getExpansions("diy_chi").length >= 6;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.gainMaxHp(1);
				await player.recover(1);
				await player.removeSkills(["diy_chenqing", "diy_xiaoshan"]);
				await player.addSkills(["diy_yunshou", "diy_xiaoshan_ex"]);
				// 切换觉醒立绘（若图片异常则静默忽略不报错）
				game.broadcastAll(
					(target, img) => {
						try {
							if (target.name === "diy_xjyh_limi" && target.node?.avatar) {
								target.smoothAvatar?.(false);
								target.node.avatar.setBackgroundImage(img);
							} else if (target.name2 === "diy_xjyh_limi" && target.node?.avatar2) {
								target.smoothAvatar?.(true);
								target.node.avatar2.setBackgroundImage(img);
							}
						} catch {}
					},
					player,
					"extension/reconstruct_sgs/image/character/diy_xjyh_limi_awakened.webp"
				);
				player.insertPhase();
			},
		},
		diy_yunshou: {
			audio: "drlt_poshi",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return player.getExpansions("diy_chi").length > 0;
			},
			group: ["diy_yunshou_damage"],
			async content(event, trigger, player) {
				const exps = player.getExpansions("diy_chi");
				if (!exps.length) {
					return;
				}
				const enemyCount = Math.max(1, game.countPlayer(p => p !== player && get.attitude(player, p) < 0));
				const { bool, links } = (await player
					.chooseCardButton({
						prompt: "陨首：选择任意张“敕”转化为单目标伤害牌（目标数上限改为所选张数）",
						cards: exps,
						select: [1, exps.length],
						ai(button) {
							if (ui.selected.buttons.length >= enemyCount) {
								return 0;
							}
							return 10 - get.value(button.link, player);
						},
					})
					.forResult()) ?? {};
				if (!bool || !links?.length) {
					return;
				}
				const chosenChi: Card[] = links.slice();
				const x = chosenChi.length;
				const cardOptions = ["sha", "huosha", "leisha", "juedou", "huogong"];
				const { control } = (await player
					.chooseControl(cardOptions)
					.set("prompt", `陨首：选择转化成的单目标伤害牌（至多指定 ${x} 名目标，无距离次数限制）`)
					.set("ai", () => "sha")
					.forResult()) ?? {};
				const pickedName = control || "sha";
				const vcard =
					pickedName === "huosha"
						? { name: "sha", nature: "fire", isCard: true }
						: pickedName === "leisha"
							? { name: "sha", nature: "thunder", isCard: true }
							: { name: pickedName, isCard: true };

				const validTargets = game.filterPlayer(t => t !== player && lib.filter.targetEnabled2(vcard, player, t));
				if (!validTargets.length) {
					return;
				}
				const tRes = await player
					.chooseTarget({
						prompt: `陨首：选择 1~${x} 名目标使用【${get.translation(pickedName)}】`,
						selectTarget: [1, Math.min(x, validTargets.length)],
						filterTarget(card, player, target) {
							return validTargets.includes(target);
						},
						ai(target) {
							return get.effect(target, vcard, player, player);
						},
					})
					.forResult();
				if (!tRes.bool || !tRes.targets?.length) {
					return;
				}
				const loseEvt = player.loseToDiscardpile({ cards: chosenChi });
				loseEvt.set("diy_lost_chi", true);
				await loseEvt;
				const useEvt = player.useCard({
					card: vcard,
					targets: tRes.targets.sortBySeat(player),
					addCount: false,
				});
				useEvt.set("diy_yunshou_triggered", false);
				await useEvt;
			},
			subSkill: {
				damage: {
					audio: "drlt_poshi",
					trigger: {
						source: "damageSource",
					},
					forced: true,
					filter(event) {
						const useEvt = event.getParent("useCard");
						return Boolean(useEvt && useEvt.diy_yunshou_triggered === false);
					},
					async content(event, trigger, player) {
						const useEvt = trigger.getParent("useCard");
						if (!useEvt || useEvt.diy_yunshou_triggered !== false) {
							return;
						}
						useEvt.diy_yunshou_triggered = true;
						const drawRes = await player.draw(2).forResult();
						const drawn: Card[] = (drawRes?.cards ?? []).filter((c: Card) => player.getCards("h").includes(c));
						if (!drawn.length || !player.isIn()) {
							return;
						}
						let toPut = drawn[0];
						if (drawn.length > 1) {
							const { bool, links } = (await player
								.chooseCardButton({
									prompt: "陨首：将其中一张牌置于武将牌前作为“敕”",
									cards: drawn,
									select: 1,
									forced: true,
									ai(button) {
										return 10 - get.value(button.link, player);
									},
								})
								.forResult()) ?? {};
							if (bool && links?.length) {
								toPut = links[0];
							}
						}
						await player.addToExpansion({
							cards: [toPut],
							source: player,
							animate: "give",
							gaintag: ["diy_chi"],
						});
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player(player) {
						return player.getExpansions("diy_chi").length > 0 ? 2 : 0;
					},
				},
				threaten: 2,
			},
		},
		diy_xiaoshan_ex: {
			audio: "rende",
			forced: true,
			marktext: "敕",
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			mod: {
				maxHandcardFinal(player) {
					return player.getExpansions("diy_chi").length;
				},
			},
			group: ["diy_xiaoshan_ex_useEnd", "diy_xiaoshan_ex_loseChi"],
			subSkill: {
				useEnd: {
					audio: "rende",
					trigger: {
						player: "phaseUseEnd",
					},
					forced: true,
					filter(event, player) {
						return player.countCards("h") > player.hp;
					},
					async content(event, trigger, player) {
						const excess = player.countCards("h") - player.hp;
						if (excess <= 0) {
							return;
						}
						const { bool, cards } = (await player
							.chooseCard({
								prompt: `孝赡：选择${excess}张超出体力值的手牌（随后选择全部弃置或交给一名其他角色）`,
								position: "h",
								selectCard: excess,
								forced: true,
								ai(card) {
									return 6 - get.value(card);
								},
							})
							.forResult()) ?? {};
						const chosen: Card[] = bool && cards?.length ? cards.slice() : player.getCards("h").slice(0, excess);
						if (!chosen.length) {
							return;
						}
						const hasOther = game.hasPlayer(p => p !== player && p.isIn());
						if (!hasOther) {
							await player.discard({ cards: chosen, discarder: player });
							return;
						}
						const { control } = (await player
							.chooseControl(["交给一名其他角色", "全部弃置"])
							.set("prompt", `孝赡：如何处理这${chosen.length}张超出体力值的手牌？`)
							.set("ai", () => (game.hasPlayer(p => p !== player && get.attitude(player, p) > 0) ? "交给一名其他角色" : "全部弃置"))
							.forResult()) ?? {};
						if (control === "交给一名其他角色") {
							const tRes = await player
								.chooseTarget({
									prompt: `孝赡：选择一名其他角色获得这${chosen.length}张牌`,
									filterTarget: lib.filter.notMe,
									forced: true,
									ai(target) {
										return get.attitude(player, target);
									},
								})
								.forResult();
							if (tRes.bool && tRes.targets?.length) {
								await player.give(chosen, tRes.targets[0]);
								return;
							}
						}
						await player.discard({ cards: chosen, discarder: player });
					},
				},
				loseChi: {
					audio: "rende",
					trigger: {
						player: "loseAfter",
						global: ["loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						const evt = event.getl(player);
						if (!evt?.xs?.length) {
							return false;
						}
						return Boolean(event.diy_lost_chi || event.getParent()?.diy_lost_chi || evt.xs.some(c => c.hasGaintag?.("diy_chi")));
					},
					async content(event, trigger, player) {
						const targetNum = Math.min(player.getHandcardLimit(), 5);
						const diff = targetNum - player.countCards("h");
						if (diff > 0) {
							await player.draw(diff);
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		// ================= 张华 =================
		diy_xuanjian: {
			audio: "xuanjian",
			locked: true,
			zhuanhuanji: true,
			mark: true,
			marktext: "☯",
			intro: {
				content(storage, player) {
					const bonus = player.storage.diy_xuanjian_range || 0;
					const state = storage
						? "阴：你使用牌时，攻击范围+1（本轮至多5）并取消此牌的所有目标。"
						: "阳：你使用牌时，攻击范围+1（本轮至多5）并改为重铸两张同名牌或同名牌+装备/延时锦囊（不足全重铸），视为使用此牌。";
					return `${state}<br>本轮攻击范围加成：+${bonus}`;
				},
			},
			mod: {
				attackRange(player, num) {
					return num + (player.storage.diy_xuanjian_range || 0);
				},
			},
			trigger: {
				player: "useCard",
			},
			forced: true,
			filter(event, player) {
				if (player.hasSkill("diy_zhiyuan_disable") || event._diyXuanjianVirtual) {
					return false;
				}
				return true;
			},
			async content(event, trigger, player) {
				if (player.getAttackRange() < 5) {
					player.storage.diy_xuanjian_range = (player.storage.diy_xuanjian_range || 0) + 1;
				}
				const isYin = Boolean(player.storage.diy_xuanjian);
				if (!isYin) {
					// 阳：重铸原牌 + 额外 1 张同名/装备/延时锦囊牌（不足则全重铸），视为使用此牌
					const origCards: Card[] = Array.isArray(trigger.cards) ? trigger.cards.slice() : [];
					const extraCandidates = player.getCards(
						"he",
						c =>
							!origCards.includes(c) &&
							(c.name === trigger.card.name || get.type(c) === "equip" || get.type(c) === "delay")
					);
					if (extraCandidates.length > 0) {
						let pickedExtra = extraCandidates[0];
						if (extraCandidates.length > 1) {
							const { bool, cards } =
								(await player
									.chooseCard({
										prompt: `悬剑（阳）：选择一张【${get.translation(trigger.card.name)}】、装备牌或延时锦囊牌重铸`,
										position: "he",
										selectCard: 1,
										forced: true,
										filterCard(card) {
											return extraCandidates.includes(card);
										},
										ai(card) {
											// 优先重铸卡手延时锦囊、低价值装备或多余同名牌，保护唯一桃/关键武器
											if (get.type(card) === "delay") {
												return 10;
											}
											if (card.name === "tao" && player.countCards("h", "tao") <= 1) {
												return 0.5;
											}
											if (get.type(card) === "equip" && get.position(card) === "e") {
												return 3 - get.equipValue(card, player) * 0.3;
											}
											return 8 - get.value(card, player);
										},
									})
									.forResult()) ?? {};
							if (bool && cards?.length) {
								pickedExtra = cards[0];
							}
						}
						await player.recast([pickedExtra]);
					}
					if (origCards.length > 0) {
						trigger.cards.length = 0;
						await game.cardsDiscard(origCards);
						await player.draw(origCards.length);
					}
					trigger._diyXuanjianVirtual = true;
					player.changeZhuanhuanji("diy_xuanjian");
				} else {
					// 阴：取消此牌所有目标并切回阳
					trigger.targets.length = 0;
					trigger.all_excluded = true;
					game.log(player, "的【悬剑（阴）】取消了", trigger.card, "的所有目标");
					player.changeZhuanhuanji("diy_xuanjian");
				}
			},
			group: ["diy_xuanjian_roundClear"],
			subSkill: {
				roundClear: {
					trigger: {
						global: "roundStart",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_xuanjian_range = 0;
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_zhiyuan: {
			audio: "zhiyuan",
			group: ["diy_zhiyuan_draw", "diy_zhiyuan_use", "diy_zhiyuan_before", "diy_zhiyuan_clear"],
			subSkill: {
				draw: {
					audio: "zhiyuan",
					trigger: {
						source: "damageSource",
						player: "damageEnd",
					},
					usable: 1,
					check() {
						return true;
					},
					prompt2(event, player) {
						const x = Math.min(5, Math.max(1, player.getAttackRange()));
						return `摸${x}张牌（当前攻击范围）`;
					},
					async content(event, trigger, player) {
						const x = Math.min(5, Math.max(1, player.getAttackRange()));
						await player.draw(x);
					},
				},
				use: {
					audio: "zhiyuan",
					enable: "phaseUse",
					filter(event, player) {
						return !player.storage.diy_zhiyuan_opt2_used;
					},
					async content(event, trigger, player) {
						player.storage.diy_zhiyuan_opt2_used = true;
						player.addTempSkill("diy_zhiyuan_disable");
						player.addTempSkill("diy_zhiyuan_thunder");
					},
					ai: {
						order: 6.5,
						result: {
							player(player) {
								const isYin = Boolean(player.storage.diy_xuanjian);
								const hasAtk = player.hasCards("h", c => get.tag(c, "damage") > 0 && player.hasUseTarget(c));
								// 攻击范围已叠高且有爆发牌，或处于阴状态且手里有关键输出牌时主动关闭悬剑并转雷伤
								if (isYin && hasAtk) {
									return 2;
								}
								if (player.getAttackRange() >= 3 && hasAtk && game.hasPlayer(p => get.attitude(player, p) < 0 && p.isLinked())) {
									return 1.8;
								}
								return 0;
							},
						},
					},
				},
				before: {
					audio: "zhiyuan",
					trigger: {
						player: "useCardBefore",
					},
					filter(event, player) {
						if (player.storage.diy_zhiyuan_opt2_used || player.hasSkill("diy_zhiyuan_disable")) {
							return false;
						}
						return Boolean(player.storage.diy_xuanjian) || get.tag(event.card, "damage") > 0;
					},
					check(event, player) {
						const isYin = Boolean(player.storage.diy_xuanjian);
						const name = event.card.name;
						// 阴状态撞上关键救命/防御/伤害牌时果断关闭悬剑，避免空放！
						if (isYin) {
							if (["shan", "tao", "jiu", "wuxie"].includes(name) || get.tag(event.card, "damage") > 0) {
								return true;
							}
							return player.getUseValue(event.card) >= 5.5;
						}
						// 阳状态时仅在伤害牌能打出铁索雷伤连锁时提前转雷
						if (get.tag(event.card, "damage") > 0 && (event.targets ?? []).some((t: Player) => t.isLinked())) {
							return true;
						}
						return false;
					},
					prompt2: "令【悬剑】本回合失效，且本回合你造成的伤害改为雷电伤害",
					async content(event, trigger, player) {
						player.storage.diy_zhiyuan_opt2_used = true;
						player.addTempSkill("diy_zhiyuan_disable");
						player.addTempSkill("diy_zhiyuan_thunder");
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_zhiyuan_opt2_used;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_zhiyuan_disable: {
			charlotte: true,
			mark: true,
			marktext: "志",
			intro: {
				content: "本回合【悬剑】失效，且你造成的伤害改为雷电伤害",
			},
		},
		diy_zhiyuan_thunder: {
			charlotte: true,
			trigger: {
				source: "damageBegin1",
			},
			forced: true,
			filter(event) {
				return event.nature !== "thunder";
			},
			async content(event, trigger) {
				game.setNature(trigger, "thunder");
			},
		},
		diy_xjyh_dezheng: {
			audio: "rende",
			enable: "phaseUse",
			filter(event, player) {
				return player.countCards("j") < 3 && player.countCards("h", c => isDezhengCard(c, player)) > 0;
			},
			filterCard(card, player) {
				return isDezhengCard(card, player);
			},
			position: "h",
			discard: false,
			lose: false,
			delay: false,
			prompt: "【德政】：将一张能使用的基本牌或普通锦囊牌置入判定区并摸1张牌",
			check(card) {
				const player = get.player();
				// 满血或即将满血不放桃
				if (card.name === "tao" && player.hp >= player.maxHp - 1) {
					return 0;
				}
				// 优先把距离不够的杀、多余杀或进攻锦囊置入判定区过牌并蓄爆
				if (card.name === "sha") {
					const hasInRange = game.hasPlayer(t => t !== player && get.attitude(player, t) < 0 && player.inRange(t));
					if (!hasInRange || player.countUsed("sha") > 0) {
						return 10 - get.value(card);
					}
					return 5.5 - get.value(card);
				}
				if (["guohe", "shunshou", "nanman", "wanjian", "juedou", "huogong", "tiesuo"].includes(card.name)) {
					return 8.5 - get.value(card) * 0.5;
				}
				if (card.name === "wuzhong") {
					return 2;
				}
				return 6 - get.value(card);
			},
			async content(event, trigger, player) {
				const card = event.cards?.[0];
				if (!card || !player.isIn()) {
					return;
				}
				const vJudge = {
					name: "diy_xjyh_dezheng_trick",
					suit: get.suit(card, player),
					number: get.number(card, player),
					isCard: true,
				};
				await player.addJudge(vJudge, [card]);
				if (player.isIn()) {
					await player.draw(1);
				}
			},
			ai: {
				order: 6.5,
				result: {
					player(player) {
						return player.countCards("j") < 3 ? 1.5 : 0;
					},
				},
			},
		},
		diy_xjyh_qingqiu: {
			audio: "jizhi",
			locked: true,
			group: ["diy_xjyh_qingqiu_reset", "diy_xjyh_qingqiu_watch", "diy_xjyh_qingqiu_extraJudge"],
			subSkill: {
				reset: {
					trigger: {
						global: ["gameDrawAfter", "phaseBegin", "phaseJudgeBegin", "phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin", "phaseJieshuBegin"],
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_qq_recasted = new Set<string>();
						player.storage.diy_qq_hit3 = new Set<string>();
						player.storage.diy_qq_prev = getZoneCounts(player);
					},
				},
				watch: {
					audio: "diy_xjyh_qingqiu",
					trigger: {
						player: ["loseAfter", "gainAfter", "equipAfter", "addJudgeAfter"],
						global: ["loseAsyncAfter", "cardsDiscardAfter"],
					},
					forced: true,
					filter(event, player) {
						if (!_status.gameStarted || !player.isIn() || player.storage.diy_qq_busy) {
							return false;
						}
						const prev = player.storage.diy_qq_prev;
						const cur = getZoneCounts(player);
						if (!prev) {
							player.storage.diy_qq_prev = cur;
							return false;
						}
						return cur.h !== prev.h || cur.e !== prev.e || cur.j !== prev.j;
					},
					async content(event, trigger, player) {
						const prev = player.storage.diy_qq_prev || getZoneCounts(player);
						const cur = getZoneCounts(player);
						player.storage.diy_qq_prev = cur;

						const recasted: Set<string> = (player.storage.diy_qq_recasted ??= new Set<string>());
						const hit3: Set<string> = (player.storage.diy_qq_hit3 ??= new Set<string>());

						const zones: Array<"h" | "e" | "j"> = ["h", "e", "j"];
						const changed = zones.filter(z => cur[z] !== prev[z]);
						if (!changed.length) {
							return;
						}

						player.storage.diy_qq_busy = true;
						try {
							// 子效果 A：某区域牌数变化后为 1 → 可重铸其他两区任意张牌（每阶段每区至多 1 次）
							for (const z of changed) {
								if (!player.isIn()) {
									break;
								}
								if (cur[z] === 1 && !recasted.has(z)) {
									const otherPos = z === "h" ? "ej" : z === "e" ? "hj" : "he";
									if (player.countCards(otherPos) > 0) {
										recasted.add(z);
										const zoneName = z === "h" ? "手牌区" : z === "e" ? "装备区" : "判定区";
										const res =
											(await player
												.chooseCard(otherPos, [1, Infinity], `【轻裘】：${zoneName}牌数变为1，可重铸其他区域任意张牌`, false)
												.set("ai", (card: Card) => {
													const pos = get.position(card);
													// 判定区若为敌方乐/兵/闪电，果断重铸解控！
													if (pos === "j") {
														if (card.name === "lebu" || card.name === "bingliang" || card.name === "shandian") {
															return 14;
														}
														return player.countCards("j") >= 3 ? 2 : -6;
													}
													if (pos === "e") {
														return 0;
													}
													// 手牌区重铸低价值废牌
													return 5.5 - get.value(card);
												})
												.forResult()) ?? {};
										if (res.bool && Array.isArray(res.cards) && res.cards.length > 0 && player.isIn()) {
											const chosen = res.cards.slice();
											await player.loseToDiscardpile(chosen);
											game.log(player, "发动【轻裘】重铸了", chosen);
											if (player.isIn()) {
												await player.draw(chosen.length);
											}
										}
									}
								}
							}

							// 子效果 B：某区域牌数本阶段首次达到 >= 3 → 自选一个区域调整至 1
							const latest = getZoneCounts(player);
							const hitZones = changed.filter(z => (cur[z] >= 3 || latest[z] >= 3) && !hit3.has(z));
							for (const hz of hitZones) {
								if (!player.isIn()) {
									break;
								}
								hit3.add(hz);
								const cNow = getZoneCounts(player);
								const canEquipFromPile = cNow.e === 0 && Boolean(get.cardPile2(c => get.type(c) === "equip"));
								const canDezhengToJ = cNow.j === 0 && player.countCards("h", c => isDezhengCard(c, player)) > 0;

								const options: Array<{ key: "h" | "e" | "j"; label: string; score: number }> = [];
								if (cNow.e !== 1 && (cNow.e > 1 || canEquipFromPile)) {
									options.push({
										key: "e",
										label: cNow.e === 0 ? "装备区（0→1：随机装备牌堆1张装备）" : `装备区（${cNow.e}→1：弃置多余装备）`,
										score: cNow.e === 0 ? 100 : 40,
									});
								}
								if (cNow.h !== 1) {
									options.push({
										key: "h",
										label: cNow.h === 0 ? "手牌区（0→1：摸1张牌）" : `手牌区（${cNow.h}→1：弃置多余手牌）`,
										score: cNow.h === 0 ? 80 : 10,
									});
								}
								if (cNow.j !== 1 && (cNow.j > 1 || canDezhengToJ)) {
									options.push({
										key: "j",
										label: cNow.j === 0 ? "判定区（0→1：置入1张德政牌）" : `判定区（${cNow.j}→1：弃置多余判定牌）`,
										score: cNow.j === 0 ? 65 : 30,
									});
								}

								if (!options.length) {
									continue;
								}

								let pickedKey: "h" | "e" | "j" = options[0].key;
								if (options.length > 1) {
									const labels = options.map(o => o.label);
									const bestOpt = options.slice().sort((a, b) => b.score - a.score)[0];
									const ctrlRes =
										(await player
											.chooseControl(labels)
											.set("prompt", "【轻裘】：选择一个区域将牌数调整至1")
											.set("ai", () => bestOpt.label)
											.forResult()) ?? {};
									const found = options.find(o => o.label === ctrlRes.control);
									pickedKey = found ? found.key : bestOpt.key;
								}

								if (!player.isIn()) {
									break;
								}

								if (pickedKey === "h") {
									const hCount = player.countCards("h");
									if (hCount === 0) {
										await player.draw(1);
									} else if (hCount > 1) {
										await player.chooseToDiscard("h", hCount - 1, true);
									}
								} else if (pickedKey === "e") {
									const eCount = player.countCards("e");
									if (eCount === 0) {
										const eqCard = get.cardPile2(c => get.type(c) === "equip");
										if (eqCard) {
											await player.equip(eqCard);
										}
									} else if (eCount > 1) {
										await player.chooseToDiscard("e", eCount - 1, true);
									}
								} else if (pickedKey === "j") {
									const jCount = player.countCards("j");
									if (jCount === 0) {
										const dzRes =
											(await player
												.chooseCard("h", true, c => isDezhengCard(c, player), "【轻裘】：选择一张牌置入判定区（德政）")
												.set("ai", (card: Card) => 8 - get.value(card))
												.forResult()) ?? {};
										const card = dzRes.cards?.[0];
										if (card && player.isIn()) {
											await player.addJudge(
												{
													name: "diy_xjyh_dezheng_trick",
													suit: get.suit(card, player),
													number: get.number(card, player),
													isCard: true,
												},
												[card]
											);
										}
									} else if (jCount > 1) {
										const jDiscardRes =
											(await player
												.chooseCard("j", jCount - 1, true, `【轻裘】：选择${jCount - 1}张判定区牌置入弃牌堆`)
												.set("ai", (card: Card) => (card.name === "diy_xjyh_dezheng_trick" ? 1 : 10))
												.forResult()) ?? {};
										if (Array.isArray(jDiscardRes.cards) && jDiscardRes.cards.length > 0 && player.isIn()) {
											await player.loseToDiscardpile(jDiscardRes.cards);
										}
									}
								}
							}
						} finally {
							player.storage.diy_qq_prev = getZoneCounts(player);
							player.storage.diy_qq_busy = false;
						}
					},
				},
				extraJudge: {
					audio: "diy_xjyh_qingqiu",
					trigger: {
						player: "phaseJieshuBegin",
					},
					forced: true,
					async content(event, trigger, player) {
						if (player.isIn()) {
							await player.phaseJudge();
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
		diy_xjyh_limi: "李密",
		diy_xjyh_zhanghua: "张华",
		diy_xjyh_yanghu: "羊祜",
		diy_xjyh_dezheng_trick: "德政",
		diy_xjyh_dezheng_trick_bg: "德",
		diy_xjyh_dezheng_trick_info: "判定时，若判定牌与原牌颜色相同，你可以无距离次数限制视为使用原牌；若不同，你获得判定牌。",
		diy_xjyh_qingqiu: "轻裘",
		diy_xjyh_qingqiu_info:
			"锁定技，你的一个区域牌数变化时，若为1，你可重铸其他区域任意张牌；一个区域牌数本阶段第一次达到3及以上时，你将一个区域中的牌数调整至1；你的结束阶段，你获得一个额外的判定阶段。",
		diy_xjyh_dezheng: "德政",
		diy_xjyh_dezheng_info:
			"出牌阶段，若你的判定区牌数小于3，你可以将一张能使用的基本牌或普通锦囊牌置入判定区并摸1张牌；判定时，若与此牌颜色相同，你可以视为使用之（无距离、无次数限制）；不同，你获得判定牌。",
		diy_xuanjian: "悬剑",
		diy_xuanjian_info:
			"锁定技，转换技，你使用牌时，令你本轮内攻击范围+1（至多增至5）并：阳，改为重铸两张同名牌或重铸一张同名牌与一张装备牌/延时锦囊牌（不足两张则全重铸），视为使用此牌；阴，取消此牌的所有目标。",
		diy_zhiyuan: "志远",
		diy_zhiyuan_draw: "志远",
		diy_zhiyuan_use: "志远",
		diy_zhiyuan_before: "志远",
		diy_zhiyuan_disable: "志远",
		diy_zhiyuan_info:
			"每回合每项限一次，你可以：①造成或受到伤害后，摸X张牌（X为你的攻击范围，至多为5）；②于出牌阶段或你需要使用牌时，令【悬剑】本回合失效，且本回合你造成的伤害改为雷电伤害。",
		diy_chi: "敕",
		diy_chenqing: "陈情",
		diy_chenqing_info:
			"每回合限一次，当你成为【杀】或普通锦囊牌的目标时，你可以将手牌补至手牌上限并弃置至少X张牌（不足则本回合此技能失效），然后展示所有手牌，若没有【杀】，取消此目标并摸一张牌；若没有【闪】，重置此技能。（X为本回合此技能发动次数）",
		diy_xiaoshan: "孝赡",
		diy_xiaoshan_info:
			"锁定技，每回合结束时，若你有本回合摸牌阶段外获得的手牌，你将其中至少一张置于你武将牌前，称为“敕”，每置入一张便令你的手牌上限永久+1。",
		diy_jinjie: "尽节",
		diy_jinjie_info:
			"觉醒技，每回合结束时，若你的“敕”达到六或更多，你加一点体力上限并回复一点体力，失去“陈情”并获得“陨首”，然后修改“孝赡”并执行一个额外回合。",
		diy_yunshou: "陨首",
		diy_yunshou_info:
			"出牌阶段限一次，你可以将任意张“敕”当任意单目标伤害牌使用，此牌的目标数上限改为X。此牌首次造成伤害时，你摸两张牌并将其中一张置于武将牌前称为“敕”。（X为你转化“敕”的数量）",
		diy_xiaoshan_ex: "孝赡",
		diy_xiaoshan_ex_info:
			"锁定技，①你的手牌上限改为“敕”的数量。出牌阶段结束时，弃置大于你体力值部分的牌或将之交给一名其他角色。②你失去“敕”时，将手牌补至手牌上限（至多补至5）。",
		huosha: "火杀",
		leisha: "雷杀",
	},
};

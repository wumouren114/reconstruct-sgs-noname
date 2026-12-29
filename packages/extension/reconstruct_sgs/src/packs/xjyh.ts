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

const jianlianHandledMap = new WeakMap<object, Set<Card>>();

function getJianlianDiscardCards(event: any, player: Player): Card[] {
	const result: Card[] = [];
	const rootKey = event.getParent?.("lose") || event.getParent?.() || event;
	let handled = jianlianHandledMap.get(rootKey);
	if (!handled) {
		handled = new Set<Card>();
		jianlianHandledMap.set(rootKey, handled);
	}
	const inspectLoseEvent = (evt: any) => {
		const info = evt?.getl?.(player);
		const map = info?.gaintag_map;
		if (!map) {
			return;
		}
		const cards: Card[] = [...(info.hs ?? []), ...(info.cards2 ?? [])];
		for (const c of cards) {
			if (!c || handled!.has(c) || result.includes(c)) {
				continue;
			}
			const tags: string[] | undefined = map[c.cardid];
			if (Array.isArray(tags) && tags.includes("diy_jianlian") && get.position(c, true) === "d") {
				result.push(c);
			}
		}
	};
	inspectLoseEvent(event);
	if (event.name === "cardsDiscard") {
		inspectLoseEvent(event.getParent?.());
		inspectLoseEvent(event.getParent?.(2));
	}
	return result;
}

let inDingpanRangeCheck = false;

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
		diy_xjyh_wangyuanji: {
			sex: "female",
			group: "jin",
			hp: 3,
			skills: ["diy_shiren", "diy_jianlian"],
			img: "extension/reconstruct_sgs/image/character/diy_xjyh_wangyuanji.webp",
		},
		diy_xjyh_simazhao: {
			sex: "male",
			group: "jin",
			hp: 3,
			skills: ["diy_zhaoran", "diy_choufa", "diy_dingpan"],
			isZhugong: true,
			img: "extension/reconstruct_sgs/image/character/diy_xjyh_simazhao.webp",
		},
		diy_xjyh_simayi: {
			sex: "male",
			group: "jin",
			hp: 3,
			skills: ["diy_mouju", "diy_yingjian"],
			img: "extension/reconstruct_sgs/image/character/diy_xjyh_simayi.webp",
		},
	},
	characterTitle: {
		diy_xjyh_limi: "陈情陨首",
		diy_xjyh_zhanghua: "剑气冲斗",
		diy_xjyh_yanghu: "轻裘缓带",
		diy_xjyh_wangyuanji: "识微俭德",
		diy_xjyh_simazhao: "狼顾昭心",
		diy_xjyh_simayi: "狼顾鹰视",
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
				order(item, player) {
					const j = player.countCards("j");
					// 判定区 0→1（触发轻裘重铸）或 2→3（触发轻裘 3→1 免费装备/循环）时优先发动，抢先展开循环
					if (j === 0 || j === 2) {
						return 8.5;
					}
					// 判定区已有 1 张时，先打出手牌中的直接输出牌，再用剩余牌推进到 2~3
					return 3.2;
				},
				result: {
					player(player) {
						const j = player.countCards("j");
						if (j >= 3) {
							return 0;
						}
						// 凑 0→1 或 2→3 轻裘循环收益极高
						if (j === 0 || j === 2) {
							return 2.2;
						}
						// j === 1 时，手牌充裕（>=3）或有低价值/溢出杀才继续推向 j=2
						return player.countCards("h") >= 3 || player.countUsed("sha") > 0 ? 1.3 : 0.4;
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
										const scoreCard = (card: Card) => {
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
										};
										let chosen: Card[] = [];
										if (otherPos.includes("j")) {
											// 无名杀原生 chooseCard 无法直接点选判定区（"j"）牌，必须改用 chooseCardButton 弹窗点选
											const poolCards = player.getCards(otherPos);
											const btnRes =
												(await player
													.chooseCardButton(
														poolCards,
														[1, poolCards.length],
														`【轻裘】：${zoneName}牌数变为1，可重铸其他区域任意张牌`,
														false
													)
													.set("ai", (button: any) => scoreCard(button.link))
													.forResult()) ?? {};
											if (btnRes.bool && Array.isArray(btnRes.links) && btnRes.links.length > 0) {
												chosen = btnRes.links.slice();
											}
										} else {
											const res =
												(await player
													.chooseCard(otherPos, [1, Infinity], `【轻裘】：${zoneName}牌数变为1，可重铸其他区域任意张牌`, false)
													.set("ai", scoreCard)
													.forResult()) ?? {};
											if (res.bool && Array.isArray(res.cards) && res.cards.length > 0) {
												chosen = res.cards.slice();
											}
										}
										if (chosen.length > 0 && player.isIn()) {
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
										score: cNow.e === 0 ? 120 : 55,
									});
								}
								if (cNow.h !== 1) {
									options.push({
										key: "h",
										label: cNow.h === 0 ? "手牌区（0→1：摸1张牌）" : `手牌区（${cNow.h}→1：弃置多余手牌）`,
										score: cNow.h === 0 ? 95 : cNow.h === 2 ? 25 : -20,
									});
								}
								if (cNow.j !== 1 && (cNow.j > 1 || canDezhengToJ)) {
									options.push({
										key: "j",
										label: cNow.j === 0 ? "判定区（0→1：置入1张德政牌）" : `判定区（${cNow.j}→1：弃置多余判定牌）`,
										score: cNow.j === 0 ? 80 : 45,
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
										const judgeCards = player.getCards("j");
										const jDiscardRes =
											(await player
												.chooseCardButton(judgeCards, jCount - 1, true, `【轻裘】：选择${jCount - 1}张判定区牌置入弃牌堆`)
												.set("ai", (button: any) => (button.link?.name === "diy_xjyh_dezheng_trick" ? 1 : 10))
												.forResult()) ?? {};
										if (Array.isArray(jDiscardRes.links) && jDiscardRes.links.length > 0 && player.isIn()) {
											await player.loseToDiscardpile(jDiscardRes.links);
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

		// ================= 王元姬 =================
		diy_shiren: {
			audio: "qianxi",
			round: 1,
			trigger: {
				global: "phaseZhunbeiBegin",
			},
			filter(event, player) {
				return Boolean(event.player && event.player !== player && event.player.isIn() && event.player.countCards("h") > 0);
			},
			check(event, player) {
				const target = event.player;
				const att = get.attitude(player, target);
				// 优先对敌方核心或少手牌敌人发动（易猜对或偷关键牌）；若己方极缺牌也可权衡对队友发动
				if (att < 0) {
					return target.countCards("h") <= 4 || player.countCards("h") <= 3;
				}
				return player.countCards("h") <= 1 && target.countCards("h") >= 3;
			},
			prompt2(event) {
				return `每轮限一次：观看${get.translation(event.player)}手牌并选一张与牌堆顶两张牌混洗猜测`;
			},
			async content(event, trigger, player) {
				const target: Player = trigger.player;
				let rightCount = 0;
				let prevPool: Card[] = [];
				const originHandSet = new Set<Card>();

				while (player.isIn() && target.isIn() && target.countCards("h") > 0) {
					const pickRes =
						(await player
							.choosePlayerCard(target, "h", true, "visible")
							.set("prompt", `识人：观看${get.translation(target)}的手牌并选择一张进行混洗猜测（已猜对${rightCount}次）`)
							.set("ai", (button: any) => {
								const c: Card = button.link;
								if (get.attitude(player, target) < 0) {
									return get.value(c, target) + (["tao", "jiu", "wuxie", "shunshou"].includes(c.name) ? 3 : 0);
								}
								return 10 - get.value(c, target);
							})
							.forResult()) ?? {};
					const chosenCard: Card | undefined = pickRes.cards?.[0] ?? pickRes.links?.[0];
					if (!chosenCard) {
						break;
					}
					originHandSet.add(chosenCard);
					await target.lose(chosenCard, ui.ordering);

					const top2: Card[] = get.cards(2);
					if (top2.length) {
						await game.cardsGotoOrdering(top2);
					}
					const currentPool: Card[] = [...prevPool, ...top2, chosenCard];
					currentPool.randomSort();

					// 暗置猜测 UI（仅展示编号按钮，绝不泄露牌面；AI 同样真随机猜测，严禁作弊）
					const hiddenNodes: [number, string][] = currentPool.map((_, i) => [i, `暗置牌 ${i + 1}`]);
					const aiRandIdx = Math.floor(Math.random() * currentPool.length);
					const gRes =
						(await player
							.chooseButton({
								createDialog: [
									`识人：请猜测哪一张是${get.translation(target)}的原手牌（共${currentPool.length}张暗置牌，已猜对${rightCount}次）`,
									[hiddenNodes, "tdnodes"],
								],
								selectButton: 1,
								forced: true,
								ai(button) {
									return button.link === aiRandIdx ? 10 : 1;
								},
							})
							.forResult()) ?? {};
					const pickedIdx: number = typeof gRes.links?.[0] === "number" ? gRes.links[0] : aiRandIdx;
					if (currentPool[pickedIdx] === chosenCard) {
						rightCount++;
						prevPool = currentPool;
						game.log(player, `【识人】猜中了！（当前累计猜对${rightCount}次）`);
					} else {
						prevPool = currentPool;
						game.log(player, "【识人】未猜中，进入亮牌结算");
						break;
					}
				}

				if (!prevPool.length) {
					return;
				}
				await player.showCards(prevPool, "识人：亮出所有猜测牌");

				const suitOrder = ["spade", "heart", "club", "diamond"];
				const suitGroups = new Map<string, Card[]>();
				for (const s of suitOrder) {
					const arr = prevPool.filter(c => get.suit(c) === s);
					if (arr.length) {
						suitGroups.set(s, arr);
					}
				}
				const availSuits = Array.from(suitGroups.keys());
				const pickCount = Math.min(Math.max(1, rightCount), availSuits.length);
				let chosenSuits: string[] = availSuits.slice(0, pickCount);

				if (availSuits.length > pickCount && player.isIn()) {
					const suitButtons: [string, string][] = availSuits.map(s => {
						const arr = suitGroups.get(s) ?? [];
						const names = arr.map(c => get.translation(c)).join("、");
						return [s, `${get.translation(s)}（${arr.length}张）：${names}`];
					});
					const sRes =
						(await player
							.chooseButton({
								createDialog: [`识人：请选择获得其中${pickCount}种花色的所有牌`, [suitButtons, "tdnodes"]],
								selectButton: pickCount,
								forced: true,
								ai(button) {
									const s: string = button.link;
									const arr = suitGroups.get(s) ?? [];
									return arr.reduce((sum, c) => {
										let v = get.value(c, player);
										if (originHandSet.has(c) && get.attitude(player, target) < 0) {
											v += ["tao", "jiu", "wuxie", "shunshou"].includes(c.name) ? 4 : 1.5;
										}
										return sum + v;
									}, 0);
								},
							})
							.forResult()) ?? {};
					if (sRes.bool && sRes.links?.length) {
						chosenSuits = sRes.links.slice(0, pickCount);
					}
				}

				const toGain: Card[] = [];
				const toReturn: Card[] = [];
				const toDiscard: Card[] = [];
				for (const c of prevPool) {
					const s = get.suit(c);
					if (chosenSuits.includes(s)) {
						toGain.push(c);
					} else if (originHandSet.has(c)) {
						toReturn.push(c);
					} else {
						toDiscard.push(c);
					}
				}

				if (toGain.length && player.isIn()) {
					await player.gain(toGain, "gain2");
				} else if (toGain.length) {
					toDiscard.push(...toGain);
				}
				if (toReturn.length) {
					if (target.isIn()) {
						await target.gain(toReturn, "gain2");
					} else {
						toDiscard.push(...toReturn);
					}
				}
				if (toDiscard.length) {
					await game.cardsDiscard(toDiscard);
				}
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_jianlian: {
			audio: "qianxi",
			locked: true,
			mod: {
				ignoredHandcard(card) {
					if (card.hasGaintag("diy_jianlian")) {
						return true;
					}
				},
			},
			group: ["diy_jianlian_tag", "diy_jianlian_discard"],
			subSkill: {
				tag: {
					trigger: {
						player: "gainAfter",
						global: "loseAsyncAfter",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						return _status.currentPhase !== player && event.getg(player).length > 0;
					},
					async content(event, trigger, player) {
						const gained = trigger.getg(player);
						if (gained.length) {
							player.addGaintag(gained, "diy_jianlian");
						}
					},
				},
				discard: {
					audio: "qianxi",
					trigger: {
						global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
					},
					direct: true,
					filter(event, player) {
						if (!game.hasPlayer(p => p !== player && p.isIn())) {
							return false;
						}
						return getJianlianDiscardCards(event, player).length > 0;
					},
					async content(event, trigger, player) {
						const cards = getJianlianDiscardCards(trigger, player);
						if (!cards.length) {
							return;
						}
						const rootKey = trigger.getParent?.("lose") || trigger.getParent?.() || trigger;
						const handled = jianlianHandledMap.get(rootKey) ?? new Set<Card>();
						jianlianHandledMap.set(rootKey, handled);

						for (const card of cards) {
							if (!player.isIn() || handled.has(card) || get.position(card, true) !== "d") {
								continue;
							}
							handled.add(card);
							const cardVal = get.value(card, player);
							const tRes =
								(await player
									.chooseTarget({
										prompt: `俭敛：你可以将“俭”牌${get.translation(card)}交给一名其他角色，然后你与其各重铸一张牌`,
										filterTarget: lib.filter.notMe,
										ai(target) {
											const att = get.attitude(player, target);
											if (att > 0) {
												return att + cardVal + (target.countCards("h") <= 2 ? 3 : 0);
											}
											// 无队友时仅在牌价值极低且自己急需重铸废牌时才勉强发动
											if (cardVal <= 3.5 && player.countCards("he") >= 3) {
												return 0.5;
											}
											return 0;
										},
									})
									.forResult()) ?? {};
							if (!tRes.bool || !tRes.targets?.length) {
								continue;
							}
							const target: Player = tRes.targets[0];
							player.logSkill("diy_jianlian", target);
							if (get.position(card, true) === "d" && target.isIn()) {
								await target.gain(card, "gain2");
							}
							if (player.isIn() && player.countCards("he") > 0) {
								const r1 =
									(await player
										.chooseCard({
											position: "he",
											selectCard: 1,
											forced: true,
											prompt: "俭敛：请选择重铸自己的一张牌",
											ai(c) {
												return 8 - get.value(c, player);
											},
										})
										.forResult()) ?? {};
								if (r1.bool && r1.cards?.length) {
									await player.recast(r1.cards);
								}
							}
							if (target.isIn() && target.countCards("he") > 0) {
								const r2 =
									(await target
										.chooseCard({
											position: "he",
											selectCard: 1,
											forced: true,
											prompt: "俭敛：请选择重铸自己的一张牌",
											ai(c) {
												return 8 - get.value(c, target);
											},
										})
										.forResult()) ?? {};
								if (r2.bool && r2.cards?.length) {
									await target.recast(r2.cards);
								}
							}
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 司马昭 =================
		diy_zhaoran: {
			audio: "zhaoran",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return player.countCards("h") > 0;
			},
			async content(event, trigger, player) {
				await player.showHandcards("昭然");
				player.storage.diy_zhaoran_effect = [];
				player.addTempSkill("diy_zhaoran_effect", "phaseUseAfter");
			},
			ai: {
				order: 9.2,
				result: {
					player(player) {
						const hs = player.getCards("h");
						if (!hs.length) {
							return 0;
						}
						const suitCount: Record<string, number> = {};
						for (const c of hs) {
							const s = get.suit(c, player);
							if (s) {
								suitCount[s] = (suitCount[s] || 0) + 1;
							}
						}
						// 有单张花色或手牌数 >= 2 时积极发动昭然刷牌
						if (Object.values(suitCount).some(v => v === 1) || hs.length >= 2) {
							return 2.5;
						}
						return 0.5;
					},
				},
				threaten: 2.0,
			},
		},
		diy_zhaoran_effect: {
			audio: "zhaoran",
			charlotte: true,
			mark: true,
			marktext: "昭",
			intro: {
				name: "昭然",
				content(storage) {
					const arr: string[] = Array.isArray(storage) ? storage : [];
					return arr.length
						? `本出牌阶段已触发花色：${arr.map(s => get.translation(s)).join("、")}`
						: "本出牌阶段失去一种花色的最后一张手牌后，摸其余三种花色牌各一张";
				},
			},
			onremove: true,
			trigger: {
				player: "loseAfter",
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			forced: true,
			filter(event, player) {
				// 仅限自己的出牌阶段内触发，弃牌阶段弃置不再触发摸牌
				if (_status.currentPhase !== player || !event.getParent?.("phaseUse")?.name) {
					return false;
				}
				const hs: Card[] = event.getl?.(player)?.hs ?? [];
				if (!hs.length) {
					return false;
				}
				const used: string[] = Array.isArray(player.storage.diy_zhaoran_effect) ? player.storage.diy_zhaoran_effect : [];
				const validSuits = ["spade", "heart", "club", "diamond"];
				for (const c of hs) {
					const s = get.suit(c, player);
					if (validSuits.includes(s) && !used.includes(s) && player.countCards("h", { suit: s }) === 0) {
						return true;
					}
				}
				return false;
			},
			async content(event, trigger, player) {
				const hs: Card[] = trigger.getl?.(player)?.hs ?? [];
				const used: string[] = Array.isArray(player.storage.diy_zhaoran_effect) ? player.storage.diy_zhaoran_effect : [];
				const validSuits = ["spade", "heart", "club", "diamond"];
				const triggeredSuits: string[] = [];
				for (const c of hs) {
					const s = get.suit(c, player);
					if (
						validSuits.includes(s) &&
						!used.includes(s) &&
						!triggeredSuits.includes(s) &&
						player.countCards("h", { suit: s }) === 0
					) {
						triggeredSuits.push(s);
					}
				}
				if (!triggeredSuits.length) {
					return;
				}
				const gained: Card[] = [];
				for (const lostSuit of triggeredSuits) {
					used.add(lostSuit);
					for (const otherSuit of validSuits) {
						if (otherSuit === lostSuit) {
							continue;
						}
						const found = get.cardPile2(c => get.suit(c) === otherSuit && !gained.includes(c));
						if (found) {
							gained.push(found);
						}
					}
				}
				player.storage.diy_zhaoran_effect = used;
				player.markSkill("diy_zhaoran_effect");
				if (gained.length && player.isIn()) {
					await player.gain(gained, "gain2");
				}
			},
		},
		diy_choufa: {
			audio: "zhaoran",
			group: ["diy_choufa_damage", "diy_choufa_activate", "diy_choufa_unlimit", "diy_choufa_draw"],
			subSkill: {
				damage: {
					audio: "diy_choufa",
					trigger: {
						player: "damageEnd",
					},
					direct: true,
					async content(event, trigger, player) {
						const vSha = { name: "sha", isCard: true };
						const canSha =
							player.countDiscardableCards(player, "he") > 0 &&
							game.hasPlayer(t => t !== player && player.canUse(vSha, t, false));
						const optDraw = "摸一张牌，下回合对来源无限出牌";
						const optSha = "弃置一张牌，视为使用【杀】";
						const controls = canSha ? [optDraw, optSha, "cancel2"] : [optDraw, "cancel2"];
						const res =
							(await player
								.chooseControl(controls)
								.set("prompt", "筹伐：受到伤害后，选择一项执行")
								.set("ai", () => {
									if (canSha && player.countCards("he") >= 2) {
										const goodTarget = game.findPlayer(
											t =>
												t !== player &&
												player.canUse(vSha, t, false) &&
												get.attitude(player, t) < 0 &&
												(t.hp <= 2 || get.effect(t, vSha, player, player) > 0.8)
										);
										if (goodTarget) {
											return optSha;
										}
									}
									return optDraw;
								})
								.forResult()) ?? {};
						const choice = res.control;
						if (!choice || choice === "cancel2") {
							return;
						}
						player.logSkill("diy_choufa");
						if (choice === optDraw) {
							await player.draw(1);
							if (trigger.source?.isIn() && trigger.source !== player) {
								if (!Array.isArray(player.storage.diy_choufa_pending)) {
									player.storage.diy_choufa_pending = [];
								}
								player.storage.diy_choufa_pending.add(trigger.source);
							}
						} else if (choice === optSha) {
							const dRes =
								(await player
									.chooseToDiscard({
										position: "he",
										selectCard: 1,
										forced: false,
										prompt: "筹伐：弃置一张牌以视为使用一张【杀】",
										ai(card) {
											return 6.5 - get.value(card, player);
										},
									})
									.forResult()) ?? {};
							if (!dRes.bool || !dRes.cards?.length || !player.isIn()) {
								return;
							}
							const tRes =
								(await player
									.chooseTarget({
										prompt: "筹伐：选择一名合法目标视为对其使用一张【杀】",
										filterTarget(card, p, target) {
											return target !== p && p.canUse(vSha, target, false);
										},
										forced: true,
										ai(target) {
											return get.effect(target, vSha, player, player);
										},
									})
									.forResult()) ?? {};
							if (tRes.bool && tRes.targets?.length && player.isIn()) {
								await player.useCard(vSha, tRes.targets[0], false);
							}
						}
					},
				},
				activate: {
					trigger: {
						player: ["phaseBegin", "phaseAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						if (trigger.name === "phase" && trigger.getParent()?.name !== "phaseAfter") {
							// phaseBegin：激活上轮积攒的无限出牌目标
							const pending: Player[] = Array.isArray(player.storage.diy_choufa_pending)
								? player.storage.diy_choufa_pending.filter((p: Player) => p?.isIn?.())
								: [];
							player.storage.diy_choufa_unlimit = pending;
							player.storage.diy_choufa_pending = [];
						}
					},
				},
				unlimit: {
					charlotte: true,
					trigger: {
						player: "phaseAfter",
					},
					silent: true,
					mod: {
						cardUsableTarget(card, player, target) {
							const list: Player[] = player.storage.diy_choufa_unlimit ?? [];
							if (list.includes(target)) {
								return true;
							}
						},
					},
					async content(event, trigger, player) {
						player.storage.diy_choufa_unlimit = [];
					},
				},
				draw: {
					audio: "diy_choufa",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					filter(event, player) {
						const dmg = player.getHistory("sourceDamage", evt => evt.num > 0).reduce((s, e) => s + (e.num || 0), 0);
						return dmg > 0;
					},
					async content(event, trigger, player) {
						const dmg = player.getHistory("sourceDamage", evt => evt.num > 0).reduce((s, e) => s + (e.num || 0), 0);
						if (dmg > 0) {
							await player.draw(dmg);
						}
					},
				},
			},
			ai: {
				maixie: true,
				threaten: 1.9,
			},
		},
		diy_dingpan: {
			audio: "zhaoran",
			zhuSkill: true,
			locked: true,
			mod: {
				inRange(from, to) {
					const player = get.event()?.player;
					if (!from || !to || from === to || inDingpanRangeCheck) {
						return;
					}
					if (!from.hasSkill?.("diy_dingpan")) {
						return;
					}
					inDingpanRangeCheck = true;
					try {
						if (game.hasPlayer(p => p !== from && p.group === "jin" && p.inRange(to))) {
							return true;
						}
					} finally {
						inDingpanRangeCheck = false;
					}
				},
			},
			ai: {
				threaten: 1.3,
			},
		},

		// ================= 晋·司马懿 =================
		diy_mouju: {
			audio: "guicai",
			group: ["diy_mouju_bottom", "diy_mouju_discard", "diy_mouju_clear"],
			subSkill: {
				bottom: {
					audio: "guicai",
					trigger: {
						global: [
							"phaseZhunbeiEnd",
							"phaseJudgeEnd",
							"phaseDrawEnd",
							"phaseUseEnd",
							"phaseDiscardEnd",
							"phaseJieshuEnd",
						],
					},
					filter(event, player) {
						if (ui.cardPile.childElementCount <= 0) {
							return false;
						}
						if (_status.currentPhase === player) {
							return true;
						}
						return !player.storage.diy_mouju_out_used;
					},
					check() {
						return true;
					},
					prompt2: "观看牌堆底三张牌，获得其中一张，将其余任意张置于牌堆顶",
					async content(event, trigger, player) {
						if (_status.currentPhase !== player) {
							player.storage.diy_mouju_out_used = true;
						}
						const count = Math.min(3, ui.cardPile.childElementCount);
						if (count <= 0) {
							return;
						}
						const bottomCards: Card[] = get.bottomCards(count);
						if (!bottomCards.length) {
							return;
						}
						let picked: Card = bottomCards[0];
						if (bottomCards.length > 1) {
							const { bool, links } =
								(await player
									.chooseCardButton(bottomCards, true, "谋局：选择获得其中一张牌")
									.set("ai", (button: any) => {
										const c: Card = button.link;
										const bonus = ["tao", "wuzhong", "shunshou", "guohe", "sha", "shan"].includes(c.name) ? 2 : 0;
										return get.value(c, player) + bonus;
									})
									.forResult()) ?? {};
							if (bool && links?.length) {
								picked = links[0];
							}
						}
						const rest: Card[] = bottomCards.filter(c => c !== picked);
						await player.gain(picked, "gain2");
						if (!rest.length) {
							return;
						}
						let toTop: Card[] = [];
						if (player.isIn()) {
							const nextDrawer = _status.currentPhase?.getNext?.() ?? player.getNext();
							const nextIsAlly = Boolean(nextDrawer && get.attitude(player, nextDrawer) > 0);
							const { bool, links } =
								(await player
									.chooseCardButton(rest, [1, rest.length], "谋局：选择将任意张剩余牌置于牌堆顶（取消则全部留于牌堆底）", false)
									.set("ai", (button: any) => {
										const c: Card = button.link;
										const v = get.value(c, player);
										// 下家是队友时把好牌放顶；下家是敌人时把烂牌放顶坑敌、把好牌留底给己方【谋局】/【鹰见】
										return nextIsAlly ? v - 5.5 : 4.8 - v;
									})
									.forResult()) ?? {};
							if (bool && Array.isArray(links) && links.length) {
								toTop = links.slice();
							}
						}
						const toBottom = rest.filter(c => !toTop.includes(c));
						for (let i = toTop.length - 1; i >= 0; i--) {
							ui.cardPile.insertBefore(toTop[i], ui.cardPile.firstChild);
						}
						for (const c of toBottom) {
							ui.cardPile.appendChild(c);
						}
						game.updateRoundNumber();
						if (toTop.length) {
							game.log(player, "将", toTop.length, "张牌置于了牌堆顶");
						}
					},
				},
				discard: {
					audio: "guicai",
					trigger: {
						player: "phaseDiscardAfter",
					},
					filter(event, player) {
						let found = false;
						player.getHistory("lose", (evt: any) => {
							if (!found && evt.getParent?.("phaseDiscard") === event && Array.isArray(evt.cards)) {
								if (evt.cards.some((c: Card) => get.position(c, true) === "d")) {
									found = true;
								}
							}
							return false;
						});
						return found;
					},
					async cost(event, trigger, player) {
						const discarded: Card[] = [];
						player.getHistory("lose", (evt: any) => {
							if (evt.getParent?.("phaseDiscard") === trigger && Array.isArray(evt.cards)) {
								for (const c of evt.cards) {
									if (get.position(c, true) === "d" && !discarded.includes(c)) {
										discarded.push(c);
									}
								}
							}
							return false;
						});
						if (!discarded.length) {
							event.result = { bool: false };
							return;
						}
						const { bool, links } =
							(await player
								.chooseCardButton(discarded, [1, discarded.length], "谋局：可以将任意张本阶段弃置的牌置于牌堆底", false)
								.set("ai", (button: any) => {
									const c: Card = button.link;
									// 优先将桃/无中/顺手/过拆/杀/决斗等可在回合外【鹰见】立即打出的牌埋入牌堆底
									const yingjianBonus = ["tao", "wuzhong", "shunshou", "guohe", "sha", "juedou", "nanman", "wanjian"].includes(c.name)
										? 3.5
										: 0;
									const score = get.value(c, player) + yingjianBonus;
									return score >= 5 ? score : 0;
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(bool && Array.isArray(links) && links.length),
							cards: links ?? [],
						};
					},
					async content(event, trigger, player) {
						const cards: Card[] = (event.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
						if (!cards.length) {
							return;
						}
						for (const c of cards) {
							ui.cardPile.appendChild(c);
						}
						game.updateRoundNumber();
						game.log(player, "将", cards.length, "张本阶段弃置的牌置于了牌堆底");
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_mouju_out_used = false;
					},
				},
			},
			ai: {
				threaten: 2.0,
			},
		},
		diy_yingjian: {
			audio: "fankui",
			locked: true,
			group: ["diy_yingjian_skip", "diy_yingjian_phase", "diy_yingjian_damage"],
			subSkill: {
				skip: {
					trigger: {
						player: ["phaseJudgeBefore", "phaseUseBefore"],
					},
					forced: true,
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				phase: {
					audio: "fankui",
					trigger: {
						player: ["phaseZhunbeiBegin", "phaseDrawBegin", "phaseDiscardBegin", "phaseJieshuBegin"],
					},
					forced: true,
					async content(event, trigger, player) {
						await player.draw(1);
						if (!player.isIn() || !player.countCards("h")) {
							return;
						}
						await player.chooseToUse({
							prompt: "发动【鹰见】：你可以使用一张牌（点击取消跳过）",
							filterCard(card, p) {
								if (get.position(card) !== "h") {
									return false;
								}
								const info = get.info(card);
								if (!info || info.enable === false) {
									return false;
								}
								if (card.name === "tao" && !p.isDamaged()) {
									return false;
								}
								return Boolean(p.hasUseTarget(card, false, false));
							},
							addCount: false,
						});
					},
				},
				damage: {
					audio: "fankui",
					trigger: {
						player: "damageEnd",
					},
					getIndex(event) {
						return event.num;
					},
					filter(event, player) {
						return _status.currentPhase !== player && ui.cardPile.childElementCount > 0;
					},
					check() {
						return true;
					},
					prompt2: "亮出牌堆底三张牌，使用其中至多一张牌（其余置入弃牌堆）",
					async content(event, trigger, player) {
						const count = Math.min(3, ui.cardPile.childElementCount);
						if (count <= 0) {
							return;
						}
						const cards: Card[] = get.bottomCards(count);
						if (!cards.length) {
							return;
						}
						await game.cardsGotoOrdering(cards);
						await player.showCards(cards, "鹰见：亮出牌堆底三张牌");
						if (cards.length > 0 && player.isIn()) {
							const usable = cards.filter(c => {
								const info = get.info(c);
								if (!info || info.enable === false) {
									return false;
								}
								if (c.name === "tao" && !player.isDamaged()) {
									return false;
								}
								return Boolean(player.hasUseTarget(c, false, false));
							});
							if (usable.length) {
								const { bool, links } =
									(await player
										.chooseCardButton(usable, "鹰见：选择使用其中至多一张牌（点击取消不使用）", false)
										.set("ai", (button: any) => {
											const c: Card = button.link;
											const base = player.getUseValue(c, false);
											if (base <= 0) {
												return 0;
											}
											const bonus =
												c.name === "tao"
													? 6
													: c.name === "wuzhong"
														? 4.5
														: ["shunshou", "guohe", "juedou", "sha"].includes(c.name)
															? 2.5
															: 0;
											return base + bonus;
										})
										.forResult()) ?? {};
								if (bool && links?.length) {
									const chosen: Card = links[0];
									const useRes = (await player.chooseUseTarget(chosen, [chosen], false).forResult()) ?? {};
									if (useRes.bool) {
										cards.remove(chosen);
									}
								}
							}
						}
						const leftover = cards.filter(c => get.position(c, true) === "o");
						if (leftover.length) {
							await game.cardsDiscard(leftover);
						}
					},
				},
			},
			ai: {
				maixie: true,
				maixie_hp: true,
				threaten: 2.1,
			},
		},
	},
	translate: {
		diy_xjyh_limi: "李密",
		diy_xjyh_zhanghua: "张华",
		diy_xjyh_yanghu: "羊祜",
		diy_xjyh_wangyuanji: "王元姬",
		diy_xjyh_simazhao: "司马昭",
		diy_xjyh_simayi: "晋·司马懿",
		diy_mouju: "谋局",
		diy_mouju_bottom: "谋局",
		diy_mouju_discard: "谋局",
		diy_mouju_info:
			"每个阶段结束时（你的回合外每回合限一次），你可以观看牌堆底三张牌，获得其中一张牌，然后将剩余牌中任意张置于牌堆顶（其余留于牌堆底）；你的弃牌阶段，你可以将任意张本阶段弃置的牌置于牌堆底。",
		diy_yingjian: "鹰见",
		diy_yingjian_skip: "鹰见",
		diy_yingjian_phase: "鹰见",
		diy_yingjian_damage: "鹰见",
		diy_yingjian_info:
			"锁定技，你跳过判定阶段和出牌阶段；你回合内的每个阶段开始时，你可以摸一张牌并使用一张牌；你的回合外，当你受到1点伤害后，你可以亮出牌堆底三张牌，使用其中至多一张牌（其余置入弃牌堆）。",
		diy_zhaoran: "昭然",
		diy_zhaoran_effect: "昭然",
		diy_zhaoran_info:
			"出牌阶段限一次，你可以展示所有手牌。若如此做，本出牌阶段每当你失去一种花色的最后一张手牌后，你从牌堆中获得其余三种花色的牌各一张（每种花色每回合限一次）。",
		diy_choufa: "筹伐",
		diy_choufa_damage: "筹伐",
		diy_choufa_draw: "筹伐",
		diy_choufa_info:
			"当你受到伤害后，你可以选择一项：1.摸一张牌，下回合你对伤害来源使用牌无次数限制；2.弃置一张牌，视为对一名合法目标使用一张【杀】。每名角色的回合结束时，你摸X张牌（X为你本回合造成的伤害值）。",
		diy_dingpan: "定叛",
		diy_dingpan_info: "主公技，锁定技，晋势力角色攻击范围内的角色视为在你的攻击范围内。",
		diy_shiren: "识人",
		diy_shiren_info:
			"每轮限一次，一名其他角色的准备阶段，你可以观看其手牌并选择其中一张牌，将此牌与牌堆顶随机两张牌及本回合此前猜测过的牌混合，你猜测哪张为其手牌。若猜对，你重复此流程；若猜错，你亮出所有猜测牌，获得其中X种花色的所有牌（X为猜对次数，至少为1；未被获得的原手牌归还该角色，其余置入弃牌堆）。",
		diy_jianlian: "俭敛",
		diy_jianlian_discard: "俭敛",
		diy_jianlian_info:
			"锁定技，你于回合外获得的牌不计入手牌上限（称为“俭”）；当“俭”牌进入弃牌堆后，你可以将之交给一名其他角色，然后你与其各重铸一张牌。",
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

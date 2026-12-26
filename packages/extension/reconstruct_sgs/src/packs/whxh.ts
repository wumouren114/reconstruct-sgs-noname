import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const whxhPack: PackBundle = {
	sortKey: "reconstruct_sgs_whxh",
	sortName: "五虎兴汉",
	character: {
		diy_whxh_huangzhong: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_whxh_beishi", "diy_whxh_zhanggong"],
			img: "extension/reconstruct_sgs/image/character/diy_whxh_huangzhong.webp",
		},
		diy_whxh_machao: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_weiqi", "diy_feijiang"],
			img: "extension/reconstruct_sgs/image/character/diy_whxh_machao.webp",
		},
		diy_whxh_zhaoyun: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_juejing", "diy_powei"],
			img: "extension/reconstruct_sgs/image/character/diy_whxh_zhaoyun.webp",
		},
		diy_whxh_zhangfei: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_paoxiao", "diy_chennu"],
			img: "extension/reconstruct_sgs/image/character/diy_whxh_zhangfei.webp",
		},
		diy_whxh_guanyu: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_peidao", "diy_zhaojia", "diy_wusheng"],
			img: "extension/reconstruct_sgs/image/character/diy_whxh_guanyu.jpg",
		},
	},
	characterTitle: {
		diy_whxh_huangzhong: "百步备矢",
		diy_whxh_machao: "锦骑破军",
		diy_whxh_zhaoyun: "七进七出",
		diy_whxh_zhangfei: "据水断桥",
		diy_whxh_guanyu: "威震华夏",
	},
	skill: {
		diy_whxh_beishi: {
			audio: "liegong",
			marktext: "矢",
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
			mod: {
				globalFrom(from, to, distance) {
					if (from.getExpansions("diy_whxh_beishi").length > 0) {
						return distance + 1;
					}
				},
				targetInRange(card) {
					if (card?.diy_whxh_shi || get.event().skill === "diy_whxh_beishi") {
						return true;
					}
				},
			},
			enable: "phaseUse",
			expand_pile: "diy_whxh_beishi",
			position: "x",
			selectCard: 1,
			discard: false,
			lose: false,
			filter(event, player) {
				const exps = player.getExpansions("diy_whxh_beishi");
				if (!exps.length) {
					return false;
				}
				return exps.some(c => event.filterCard({ name: c.name, suit: c.suit, number: c.number, nature: c.nature, isCard: true, diy_whxh_shi: true }, player, event));
			},
			filterCard(card, player) {
				if (!player.getExpansions("diy_whxh_beishi").includes(card)) {
					return false;
				}
				const vcard = { name: card.name, suit: card.suit, number: card.number, nature: card.nature, isCard: true, diy_whxh_shi: true };
				const evt = get.event();
				const backupFilter = evt._backup?.filterCard;
				if (typeof backupFilter === "function") {
					return backupFilter(vcard, player, evt);
				}
				return player.hasUseTarget(vcard);
			},
			viewAs(cards) {
				if (!cards?.length) {
					return null;
				}
				const c = cards[0];
				return {
					name: c.name,
					suit: c.suit,
					number: c.number,
					nature: c.nature,
					isCard: true,
					diy_whxh_shi: true,
				};
			},
			onuse(result, player) {
				if (result.cards?.length) {
					const toRemove = result.cards.slice();
					result.cards = [];
					player.loseToDiscardpile({ cards: toRemove });
				}
			},
			prompt: "移去一张“矢”，无距离限制视为使用之",
			check(card) {
				const player = get.player();
				const base = player.getUseValue({
					name: card.name,
					suit: card.suit,
					number: card.number,
					nature: card.nature,
					isCard: true,
					diy_whxh_shi: true,
				});
				if (base <= 0) {
					return 0;
				}
				// 降低憋矢阈值：有矢且敌方残血或手牌少时果断消耗矢打伤害，不空过出牌阶段
				const hasWeakEnemy = game.hasPlayer(p => get.attitude(player, p) < 0 && (p.hp <= 2 || p.countCards("h") <= 2));
				return base + (hasWeakEnemy ? 3.5 : 2);
			},
			group: ["diy_whxh_beishi_round"],
			subSkill: {
				round: {
					audio: "liegong",
					trigger: {
						global: "roundStart",
					},
					check() {
						return true;
					},
					prompt2: "摸三张牌，然后将至多五张伤害牌置于武将牌前作为“矢”",
					async content(event, trigger, player) {
						await player.draw(3);
						const dmgCards = player.getCards("he", c => get.tag(c, "damage") > 0);
						if (!dmgCards.length) {
							return;
						}
						const { bool, cards } = (await player
							.chooseCard({
								prompt: "备矢：将至多五张伤害牌置于武将牌前作为“矢”",
								position: "he",
								selectCard: [1, Math.min(5, dmgCards.length)],
								filterCard(card) {
									return get.tag(card, "damage") > 0;
								},
								ai(card) {
									// 优先将伤害牌置为“矢”（无距离限制且不占手牌上限），并顺带凑红黑手牌数相等解锁无限出伤害牌
									// 2v2 快节奏下已有 >= 2 张矢且敌方残血时，不必过度囤积，留牌在手配合即时出杀
									const curShi = player.getExpansions("diy_whxh_beishi").length + ui.selected.cards.length;
									const hasWeakEnemy = game.hasPlayer(p => get.attitude(player, p) < 0 && p.hp <= 2);
									if (curShi >= 2 && hasWeakEnemy && card.name === "sha" && player.hasUseTarget(card)) {
										return 0;
									}
									const hands = player.getCards("h").filter(c => !ui.selected.cards.includes(c));
									const red = hands.filter(c => get.color(c) === "red").length;
									const black = hands.filter(c => get.color(c) === "black").length;
									const diff = red - black;
									const col = get.color(card);
									const parityBonus =
										get.position(card) === "h" && ((diff > 0 && col === "red") || (diff < 0 && col === "black")) ? 3.5 : 0;
									return 5.5 + parityBonus;
								},
							})
							.forResult()) ?? {};
						if (bool && cards?.length) {
							await player.addToExpansion({
								cards,
								source: player,
								animate: "give",
								gaintag: ["diy_whxh_beishi"],
							});
						}
					},
				},
			},
			ai: {
				order: 7,
				threaten: 1.8,
			},
		},
		diy_whxh_zhanggong: {
			audio: "liegong",
			mod: {
				cardUsable(card, player) {
					if (get.tag(card, "damage") > 0) {
						const hands = player.getCards("h");
						const red = hands.filter(c => get.color(c) === "red").length;
						const black = hands.filter(c => get.color(c) === "black").length;
						if (red === black) {
							return Infinity;
						}
					}
				},
			},
			group: ["diy_whxh_zhanggong_directHit", "diy_whxh_zhanggong_boost", "diy_whxh_zhanggong_clear"],
			subSkill: {
				directHit: {
					audio: "liegong",
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter(event, player) {
						const color = get.color(event.card);
						if (!color) {
							return false;
						}
						const usedColors: string[] = player.storage.diy_whxh_zhanggong_colors ?? [];
						return !usedColors.includes(color);
					},
					async content(event, trigger, player) {
						const color = get.color(trigger.card);
						if (!Array.isArray(player.storage.diy_whxh_zhanggong_colors)) {
							player.storage.diy_whxh_zhanggong_colors = [];
						}
						player.storage.diy_whxh_zhanggong_colors.add(color);
						trigger.directHit.addArray(game.filterPlayer());
						game.log(trigger.card, "不可响应");
					},
				},
				boost: {
					audio: "liegong",
					trigger: {
						player: "useCard2",
					},
					filter(event, player) {
						if (get.tag(event.card, "damage") <= 0) {
							return false;
						}
						const need = (player.storage.diy_whxh_zhanggong_times ?? 0) + 1;
						return player.countDiscardableCards(player, "he") >= need;
					},
					async cost(event, trigger, player) {
						const need = (player.storage.diy_whxh_zhanggong_times ?? 0) + 1;
						const lethalOrDirect =
							Boolean(trigger.directHit?.length) ||
							(trigger.targets ?? []).some((t: Player) => get.attitude(player, t) < 0 && (t.hp <= 2 || t.countCards("h") <= 1));
						const thresh = lethalOrDirect ? 7.2 : 5.8;
						event.result = await player
							.chooseToDiscard({
								prompt: `张弓：你可以弃置至少${need}张牌，令此牌多指定一个目标或额外结算一次`,
								position: "he",
								selectCard: [need, Infinity],
								chooseonly: true,
								ai(card) {
									if (ui.selected.cards.length >= need) {
										return 0;
									}
									return thresh - get.value(card);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						player.storage.diy_whxh_zhanggong_times = (player.storage.diy_whxh_zhanggong_times ?? 0) + 1;
						await player.discard({
							cards: event.cards,
							discarder: player,
						});
						const extraCandidates = game.filterPlayer(
							target => !trigger.targets.includes(target) && lib.filter.targetEnabled2(trigger.card, player, target)
						);
						const controls: string[] = ["额外结算一次"];
						if (extraCandidates.length) {
							controls.unshift("多指定一个目标");
						}
						const { control } = (await player
							.chooseControl(controls)
							.set("prompt", "张弓：选择一项")
							.set("ai", () => {
								const bestExtra = Math.max(0, ...extraCandidates.map(t => get.effect(t, trigger.card, player, player)));
								let doubleScore = (trigger.targets ?? []).reduce(
									(acc: number, t: Player) => acc + get.effect(t, trigger.card, player, player),
									0
								);
								if (trigger.directHit?.length && (trigger.targets ?? []).some((t: Player) => get.attitude(player, t) < 0 && t.hp <= 2)) {
									doubleScore += 4;
								}
								if (controls.includes("多指定一个目标") && bestExtra > doubleScore && bestExtra > 0) {
									return "多指定一个目标";
								}
								return "额外结算一次";
							})
							.forResult()) ?? {};
						if (control === "多指定一个目标" && extraCandidates.length) {
							const { bool, targets } = (await player
								.chooseTarget({
									prompt: `张弓：为${get.translation(trigger.card)}额外指定一个目标`,
									filterTarget(card, player, target) {
										return extraCandidates.includes(target);
									},
									forced: true,
									ai(target) {
										return get.effect(target, trigger.card, player, player);
									},
								})
								.forResult()) ?? {};
							if (bool && targets?.length) {
								trigger.targets.add(targets[0]);
								game.log(player, "为", trigger.card, "额外指定了目标", targets[0]);
							}
						} else {
							trigger.effectCount = (trigger.effectCount ?? 1) + 1;
							game.log(trigger.card, "额外结算一次");
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_whxh_zhanggong_colors = [];
						player.storage.diy_whxh_zhanggong_times = 0;
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},

		// ================= 马超 =================
		diy_weiqi: {
			audio: "tieji",
			enable: "phaseUse",
			usable: 1,
			marktext: "威",
			intro: {
				content(storage, player) {
					const suit = player.storage.diy_weiqi_suit;
					return suit ? `本回合【杀】指定目标后封锁非锁定技，且需弃置${get.translation(suit)}牌否则不可闪避` : "本回合未判定";
				},
			},
			async content(event, trigger, player) {
				const judgeRes = await player.judge().forResult();
				const suit: string | undefined = judgeRes?.suit;
				const judgeCard: Card | undefined = judgeRes?.card;
				if (suit) {
					player.storage.diy_weiqi_suit = suit;
					player.markSkill("diy_weiqi");
				}
				if (judgeCard && (get.position(judgeCard, true) === "d" || get.position(judgeCard, true) === "o")) {
					await player.gain({
						cards: [judgeCard],
						animate: "gain2",
					});
					if (player.getCards("h").includes(judgeCard)) {
						player.addGaintag([judgeCard], "diy_weiqi_card");
					}
				}
			},
			group: ["diy_weiqi_sha", "diy_weiqi_effect", "diy_weiqi_clear"],
			subSkill: {
				sha: {
					audio: "tieji",
					enable: ["chooseToUse"],
					position: "h",
					selectCard: 1,
					filterCard(card) {
						return card.hasGaintag("diy_weiqi_card");
					},
					viewAs: {
						name: "sha",
						diy_weiqi_sha_card: true,
					},
					viewAsFilter(player) {
						return player.hasCards("h", c => c.hasGaintag("diy_weiqi_card"));
					},
					prompt: "将【威骑】获得的判定牌当无距离限制的【杀】使用",
					check(card) {
						return 8 - get.value(card);
					},
					mod: {
						targetInRange(card) {
							if (card?.diy_weiqi_sha_card || get.event().skill === "diy_weiqi_sha") {
								return true;
							}
						},
					},
					ai: {
						order: 4,
						threaten: 1.5,
					},
				},
				effect: {
					audio: "tieji",
					trigger: {
						player: "useCardToPlayered",
					},
					forced: true,
					filter(event, player) {
						return Boolean(event.card?.name === "sha" && player.storage.diy_weiqi_suit && event.target?.isIn());
					},
					logTarget: "target",
					async content(event, trigger, player) {
						const target = trigger.target;
						const suit: string = player.storage.diy_weiqi_suit;
						target.addTempSkill("fengyin");
						const res = await target
							.chooseToDiscard({
								prompt: `威骑：弃置一张${get.translation(suit)}牌，否则不能使用【闪】响应此【杀】`,
								position: "he",
								filterCard: { suit },
								ai(card) {
									return 7 - get.value(card);
								},
							})
							.forResult();
						if (!res?.bool || !res.cards?.length) {
							const parent = trigger.getParent();
							if (parent?.directHit) {
								parent.directHit.add(target);
							}
							game.log(target, "无法使用【闪】响应", trigger.card);
						} else {
							const discarded = res.cards.filter((c: Card) => get.position(c, true) === "d");
							const others = game.filterPlayer(cur => cur !== player);
							const allInRange = others.length > 0 && others.every(cur => player.inRange(cur));
							if (discarded.length && player.isIn() && player.hasSkill("diy_feijiang") && allInRange) {
								const gainRes = await player
									.chooseBool({
										prompt: `飞将：是否获得${get.translation(target)}因【威骑】弃置的${get.translation(discarded)}？`,
									})
									.set("ai", () => true)
									.forResult();
								if (gainRes?.bool) {
									await player.gain({
										cards: discarded,
										animate: "gain2",
									});
								}
							}
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_weiqi_suit;
						player.unmarkSkill("diy_weiqi");
					},
				},
			},
			ai: {
				order: 9,
				result: {
					player: 2,
				},
				threaten: 1.9,
			},
		},
		diy_feijiang: {
			audio: "mashu",
			forced: true,
			marktext: "距",
			intro: {
				content(storage, player) {
					const offset = player.storage.diy_feijiang_dist ?? 0;
					const sign = offset > 0 ? `+${offset}` : `${offset}`;
					return `计算与其他角色的距离永久修正：${sign}`;
				},
			},
			mod: {
				globalFrom(from, to, distance) {
					return distance + (from.storage.diy_feijiang_dist ?? 0);
				},
				selectTarget(card, player, range) {
					if (card.name === "sha" && range[1] !== -1) {
						const others = game.filterPlayer(cur => cur !== player);
						if (others.length > 0 && others.every(cur => player.inRange(cur))) {
							range[1] = Infinity;
						}
					}
				},
			},
			group: ["diy_feijiang_dmgSource", "diy_feijiang_dmgEnd", "diy_feijiang_clear"],
			subSkill: {
				dmgSource: {
					audio: "mashu",
					trigger: {
						source: "damageSource",
					},
					forced: true,
					filter(event, player) {
						return !player.storage.diy_feijiang_src_used;
					},
					async content(event, trigger, player) {
						player.storage.diy_feijiang_src_used = true;
						player.storage.diy_feijiang_dist = (player.storage.diy_feijiang_dist ?? 0) - 1;
						player.markSkill("diy_feijiang");
						game.log(player, "计算与其他角色的距离永久-1（当前修正：", player.storage.diy_feijiang_dist, "）");
					},
				},
				dmgEnd: {
					audio: "mashu",
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					filter(event, player) {
						return !player.storage.diy_feijiang_end_used;
					},
					async content(event, trigger, player) {
						player.storage.diy_feijiang_end_used = true;
						player.storage.diy_feijiang_dist = (player.storage.diy_feijiang_dist ?? 0) + 1;
						player.markSkill("diy_feijiang");
						game.log(player, "计算与其他角色的距离永久+1（当前修正：", player.storage.diy_feijiang_dist, "）");
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_feijiang_src_used = false;
						player.storage.diy_feijiang_end_used = false;
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 赵云 =================
		diy_juejing: {
			audio: "juejing",
			forced: true,
			derivation: ["diy_zy_longdan", "diy_zy_yajiao", "diy_zy_longhun"],
			mod: {
				maxHandcardFinal(player) {
					return Math.max(0, player.hp);
				},
			},
			syncDerived(player: Player) {
				if (!player || !player.hasSkill("diy_juejing")) {
					return;
				}
				const lost = player.getDamagedHp();
				if (lost >= 2) {
					if (player.hasSkill("diy_zy_longdan")) {
						player.removeSkill("diy_zy_longdan");
					}
					if (!player.hasSkill("diy_zy_longhun")) {
						player.addSkill("diy_zy_longhun");
					}
				} else {
					if (player.hasSkill("diy_zy_longhun")) {
						player.removeSkill("diy_zy_longhun");
					}
					if (!player.hasSkill("diy_zy_longdan")) {
						player.addSkill("diy_zy_longdan");
					}
				}
				if (lost >= 1) {
					if (!player.hasSkill("diy_zy_yajiao")) {
						player.addSkill("diy_zy_yajiao");
					}
				} else {
					if (player.hasSkill("diy_zy_yajiao")) {
						player.removeSkill("diy_zy_yajiao");
					}
				}
			},
			init(player) {
				lib.skill.diy_juejing.syncDerived(player);
			},
			onremove(player) {
				player.removeSkill("diy_zy_longdan");
				player.removeSkill("diy_zy_yajiao");
				player.removeSkill("diy_zy_longhun");
			},
			group: ["diy_juejing_start", "diy_juejing_hp", "diy_juejing_maxHp"],
			subSkill: {
				start: {
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					silent: true,
					filter(event) {
						return event.name !== "phase" || game.phaseNumber === 0;
					},
					async content(event, trigger, player) {
						lib.skill.diy_juejing.syncDerived(player);
					},
				},
				hp: {
					audio: "juejing",
					trigger: {
						player: "changeHp",
					},
					forced: true,
					filter(event) {
						return Boolean(event.num && event.num !== 0);
					},
					async content(event, trigger, player) {
						lib.skill.diy_juejing.syncDerived(player);
						if (player.hp === 1) {
							await player.draw(1);
						} else if (player.hp === 0) {
							const h = player.countCards("h");
							if (h < 4) {
								await player.draw(4 - h);
							} else if (h > 4) {
								await player.chooseToDiscard({
									prompt: `绝境：弃置${h - 4}张手牌，将手牌数调整至4`,
									position: "h",
									selectCard: h - 4,
									forced: true,
									ai(card) {
										if (card.name === "tao" || card.name === "jiu" || get.suit(card) === "heart") {
											return 1;
										}
										return 8 - get.value(card);
									},
								});
							}
						}
					},
				},
				maxHp: {
					trigger: {
						player: "changeMaxHpAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						lib.skill.diy_juejing.syncDerived(player);
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_zy_longdan: {
			audio: "longdan",
			enable: ["chooseToUse", "chooseToRespond"],
			position: "h",
			selectCard: 1,
			filter(event, player) {
				return player.hasCards("h", card => {
					const map: Record<string, string> = { sha: "shan", shan: "sha", tao: "jiu", jiu: "tao" };
					const targetName = map[card.name];
					return Boolean(targetName && event.filterCard({ name: targetName, isCard: true }, player, event));
				});
			},
			filterCard(card, player) {
				const map: Record<string, string> = { sha: "shan", shan: "sha", tao: "jiu", jiu: "tao" };
				const targetName = map[card.name];
				if (!targetName) {
					return false;
				}
				const evt = get.event();
				const backupFilter = evt._backup?.filterCard;
				if (typeof backupFilter === "function") {
					return backupFilter({ name: targetName, isCard: true }, player, evt);
				}
				return true;
			},
			viewAs(cards) {
				if (!cards?.length) {
					return null;
				}
				const map: Record<string, string> = { sha: "shan", shan: "sha", tao: "jiu", jiu: "tao" };
				const targetName = map[cards[0].name];
				return targetName ? { name: targetName } : null;
			},
			prompt: "龙胆：将【杀】当【闪】、【闪】当【杀】、【桃】当【酒】、【酒】当【桃】使用或打出",
			check(card) {
				return 8 - get.value(card);
			},
			ai: {
				order: 4,
				respondSha: true,
				respondShan: true,
				save: true,
				skillTagFilter(player, tag) {
					if (tag === "respondSha") {
						return player.hasCards("h", "shan");
					}
					if (tag === "respondShan") {
						return player.hasCards("h", "sha");
					}
					if (tag === "save") {
						return player.hasCards("h", "jiu");
					}
					return false;
				},
			},
		},
		diy_zy_yajiao: {
			audio: "yajiao",
			trigger: {
				player: ["useCard", "respond"],
			},
			frequent: true,
			filter(event, player) {
				return player !== _status.currentPhase && Boolean(event.cards?.some(c => c.original === "h"));
			},
			async content(event, trigger, player) {
				const topCards = get.cards(1);
				if (!topCards.length) {
					return;
				}
				const top = topCards[0];
				await game.cardsGotoOrdering([top]);
				await player.showCards([top], `${get.translation(player)}发动【涯角】亮出了${get.translation(top)}`);
				if (get.type(top, "trick") === get.type(trigger.card, "trick")) {
					const tRes = await player
						.chooseTarget({
							prompt: `涯角：类别相同，选择一名角色获得${get.translation(top)}`,
							ai(target) {
								const att = get.attitude(player, target);
								return att > 0 ? att + Math.max(0, 5 - target.countCards("h")) : att;
							},
						})
						.forResult();
					if (tRes?.bool && tRes.targets?.length) {
						await tRes.targets[0].gain({
							cards: [top],
							animate: "gain2",
						});
						return;
					}
				} else {
					const bRes = await player
						.chooseBool({
							prompt: `涯角：类别不同，是否弃置${get.translation(top)}？`,
						})
						.set("ai", () => get.value(top, player) < 5)
						.forResult();
					if (bRes?.bool) {
						await game.cardsDiscard([top]);
						return;
					}
				}
				if (get.position(top, true) === "o") {
					ui.cardPile.insertBefore(top, ui.cardPile.firstChild);
					game.updateRoundNumber();
				}
			},
			ai: {
				threaten: 1.4,
			},
		},
		diy_zy_longhun: {
			audio: "longhun",
			group: ["diy_zy_longhun_tao", "diy_zy_longhun_sha", "diy_zy_longhun_shan", "diy_zy_longhun_wuxie"],
			subSkill: {
				tao: {
					audio: "longhun",
					enable: ["chooseToUse", "chooseToRespond"],
					position: "he",
					filterCard: { suit: "heart" },
					selectCard() {
						return Math.max(1, get.player().hp);
					},
					viewAs: { name: "tao" },
					prompt() {
						return `龙魂：将${Math.max(1, get.player().hp)}张♥牌当【桃】使用或打出`;
					},
					check(card) {
						return 8 - get.value(card);
					},
					ai: {
						save: true,
						skillTagFilter(player, tag) {
							return tag === "save" && player.countCards("he", { suit: "heart" }) >= Math.max(1, player.hp);
						},
					},
				},
				sha: {
					audio: "longhun",
					enable: ["chooseToUse", "chooseToRespond"],
					position: "he",
					filterCard: { suit: "diamond" },
					selectCard() {
						return Math.max(1, get.player().hp);
					},
					viewAs: { name: "sha", nature: "fire" },
					prompt() {
						return `龙魂：将${Math.max(1, get.player().hp)}张♦牌当火【杀】使用或打出`;
					},
					check(card) {
						return 7 - get.value(card);
					},
					ai: {
						respondSha: true,
						skillTagFilter(player, tag) {
							return tag === "respondSha" && player.countCards("he", { suit: "diamond" }) >= Math.max(1, player.hp);
						},
					},
				},
				shan: {
					audio: "longhun",
					enable: ["chooseToUse", "chooseToRespond"],
					position: "he",
					filterCard: { suit: "club" },
					selectCard() {
						return Math.max(1, get.player().hp);
					},
					viewAs: { name: "shan" },
					prompt() {
						return `龙魂：将${Math.max(1, get.player().hp)}张♣牌当【闪】使用或打出`;
					},
					check(card) {
						return 8 - get.value(card);
					},
					ai: {
						respondShan: true,
						skillTagFilter(player, tag) {
							return tag === "respondShan" && player.countCards("he", { suit: "club" }) >= Math.max(1, player.hp);
						},
					},
				},
				wuxie: {
					audio: "longhun",
					enable: ["chooseToUse", "chooseToRespond"],
					position: "he",
					filterCard: { suit: "spade" },
					selectCard() {
						return Math.max(1, get.player().hp);
					},
					viewAs: { name: "wuxie" },
					prompt() {
						return `龙魂：将${Math.max(1, get.player().hp)}张♠牌当【无懈可击】使用或打出`;
					},
					check(card) {
						return 8 - get.value(card);
					},
				},
			},
			ai: {
				threaten: 2,
			},
		},
		diy_powei: {
			audio: "longhun",
			enable: "phaseUse",
			group: ["diy_powei_clear"],
			filter(event, player) {
				if (player.hp <= 0) {
					return false;
				}
				return !player.storage.diy_powei_used_basic || !player.storage.diy_powei_used_trick;
			},
			async content(event, trigger, player) {
				const drop = player.hp;
				if (drop > 0) {
					await player.loseHp(drop);
				}
				if (!player.isAlive() || !player.isIn()) {
					return;
				}
				const allowBasic = !player.storage.diy_powei_used_basic;
				const allowTrick = !player.storage.diy_powei_used_trick;
				const list: [string, string, string][] = [];
				for (const name of lib.inpile) {
					const info = lib.card[name];
					if (!info) {
						continue;
					}
					if (info.type === "basic" && !allowBasic) {
						continue;
					}
					if (info.type === "trick" && !allowTrick) {
						continue;
					}
					if (info.type !== "basic" && info.type !== "trick") {
						continue;
					}
					const vcard = { name, isCard: true };
					if (player.hasUseTarget(vcard, false)) {
						list.push([info.type, "", name]);
					}
				}
				if (!list.length) {
					return;
				}
				const res = await player
					.chooseButton({
						prompt: "破围：选择一张基本牌或普通锦囊牌视为使用（基本/锦囊每回合各限一次）",
						dialog: ui.create.dialog("破围：选择视为使用的牌", [list, "vcard"]),
						ai(button) {
							const [, , name] = button.link;
							return player.getUseValue({ name, isCard: true });
						},
					})
					.forResult();
				if (!res?.bool || !res.links?.length) {
					return;
				}
				const [cType, , cName] = res.links[0];
				const vcard = { name: cName, isCard: true };
				const useRes = await player
					.chooseUseTarget({
						card: vcard,
						addCount: false,
						forced: false,
					})
					.forResult();
				if (useRes?.bool) {
					if (cType === "basic") {
						player.storage.diy_powei_used_basic = true;
					} else {
						player.storage.diy_powei_used_trick = true;
					}
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_powei_used_basic = false;
						player.storage.diy_powei_used_trick = false;
					},
				},
			},
			ai: {
				order(item, player) {
					// 1血空手直接破围补4牌；高血多牌时排在普通出牌之后，先把手牌打空再破围补4牌，避免被绝境强行弃牌自爆
					if (player.hp === 1 && player.countCards("h") <= 1) {
						return 7.5;
					}
					return 1.8;
				},
				result: {
					player(player) {
						if (game.hasPlayer(p => p !== player && p === _status.currentPhase && p.hasSkill("wansha"))) {
							return 0;
						}
						const saveCount =
							player.countCards("h", c => c.name === "tao" || c.name === "jiu") +
							(player.maxHp >= 2 ? player.countCards("he", { suit: "heart" }) : 0);
						if (player.hp <= 2 && player.countCards("h") <= 2 && saveCount >= 1) {
							return 3;
						}
						if (player.hp >= 3 && player.countCards("h") <= 1 && saveCount >= 2) {
							return 1.5;
						}
						if (
							player.hp === 1 &&
							player.countCards("h") <= 1 &&
							game.hasPlayer(p => p !== player && get.attitude(player, p) > 0 && p.countCards("h") >= 3)
						) {
							return 0.8;
						}
						return 0;
					},
				},
				threaten: 1.9,
			},
		},

		// ================= 张飞 =================
		diy_paoxiao: {
			audio: "paoxiao",
			forced: true,
			mod: {
				cardUsable(card) {
					if (card.name === "sha") {
						return Infinity;
					}
				},
			},
			group: ["diy_paoxiao_miss", "diy_paoxiao_apply", "diy_paoxiao_after", "diy_paoxiao_clear"],
			subSkill: {
				miss: {
					audio: "paoxiao",
					trigger: {
						player: "shaMiss",
					},
					filter(event, player) {
						return player === _status.currentPhase;
					},
					async cost(event, trigger, player) {
						const optDmg = "下一张【杀】伤害+1";
						const optHit = "下一张【杀】不可响应";
						const { control } = (await player
							.chooseControl([optDmg, optHit, "cancel2"])
							.set("prompt", "咆哮：你的【杀】被抵消，选择一项强化本回合下一张【杀】")
							.set("ai", () => {
								if (player.storage.diy_paoxiao_dmg >= 1) {
									return optHit;
								}
								return optDmg;
							})
							.forResult()) ?? {};
						event.result = {
							bool: control !== "cancel2",
							cost_data: control,
						};
					},
					async content(event, trigger, player) {
						const useEvt = trigger.getParent("useCard");
						if (useEvt) {
							useEvt.diy_paoxiao_missed = true;
						}
						if (event.cost_data === "下一张【杀】伤害+1") {
							player.storage.diy_paoxiao_dmg = (player.storage.diy_paoxiao_dmg ?? 0) + 1;
							game.log(player, `本回合下一张【杀】伤害+${player.storage.diy_paoxiao_dmg}`);
						} else if (event.cost_data === "下一张【杀】不可响应") {
							player.storage.diy_paoxiao_direct = true;
							game.log(player, "本回合下一张【杀】不可响应");
						}
					},
				},
				apply: {
					trigger: {
						player: "useCard",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						return (
							event.card?.name === "sha" &&
							((player.storage.diy_paoxiao_dmg ?? 0) > 0 || Boolean(player.storage.diy_paoxiao_direct))
						);
					},
					async content(event, trigger, player) {
						if (player.storage.diy_paoxiao_direct) {
							trigger.directHit.addArray(game.filterPlayer());
							player.storage.diy_paoxiao_direct = false;
						}
						if ((player.storage.diy_paoxiao_dmg ?? 0) > 0) {
							trigger.baseDamage = (trigger.baseDamage ?? 1) + player.storage.diy_paoxiao_dmg;
							trigger.diy_paoxiao_used_dmg = true;
						}
					},
				},
				after: {
					trigger: {
						player: "useCardAfter",
					},
					silent: true,
					filter(event) {
						return Boolean(event.diy_paoxiao_used_dmg && !event.diy_paoxiao_missed);
					},
					async content(event, trigger, player) {
						player.storage.diy_paoxiao_dmg = 0;
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_paoxiao_dmg = 0;
						player.storage.diy_paoxiao_direct = false;
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_chennu: {
			audio: "paoxiao",
			marktext: "怒",
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions("diy_nu");
				if (cards.length) {
					player.loseToDiscardpile({ cards });
				}
			},
			group: ["diy_chennu_track", "diy_chennu_intercept", "diy_chennu_recover", "diy_chennu_dying"],
			subSkill: {
				track: {
					trigger: {
						player: "loseAfter",
						global: ["loseAsyncAfter"],
					},
					silent: true,
					filter(event, player) {
						const evt = event.getl(player);
						return Boolean(evt?.cards2?.length);
					},
					async content(event, trigger, player) {
						const evt = trigger.getl(player);
						if (!evt?.cards2?.length) {
							return;
						}
						for (const c of evt.cards2) {
							c.storage = c.storage || {};
							c.storage.diy_chennu_owner = player;
						}
					},
				},
				intercept: {
					audio: "paoxiao",
					trigger: {
						global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						const cards: Card[] = event.cards ?? [];
						const lCards: Card[] = event.getl?.(player)?.cards2 ?? [];
						const all = [...cards, ...lCards];
						return all.some(c => c.storage?.diy_chennu_owner === player && get.position(c, true) === "d");
					},
					async content(event, trigger, player) {
						const cards: Card[] = trigger.cards ?? [];
						const lCards: Card[] = trigger.getl?.(player)?.cards2 ?? [];
						const unique = Array.from(new Set([...cards, ...lCards])).filter(
							c => c.storage?.diy_chennu_owner === player && get.position(c, true) === "d"
						);
						const toNu: Card[] = [];
						for (const c of unique) {
							delete c.storage.diy_chennu_owner;
							if (!c.storage.diy_nu_marked) {
								c.storage.diy_nu_marked = true;
								toNu.push(c);
							} else {
								// 带“怒”标记的牌真正进入弃牌堆后清除标记，不污染牌堆
								delete c.storage.diy_nu_marked;
							}
						}
						if (toNu.length && player.isIn()) {
							await player.addToExpansion({
								cards: toNu,
								source: player,
								animate: "give",
								gaintag: ["diy_nu"],
							});
						}
					},
				},
				recover: {
					audio: "paoxiao",
					trigger: {
						player: ["phaseBegin", "phaseEnd"],
					},
					filter(event, player) {
						return player.getExpansions("diy_nu").length > 0;
					},
					async cost(event, trigger, player) {
						const nuCards = player.getExpansions("diy_nu");
						const res = await player
							.chooseCardButton({
								prompt: "嗔怒：你可以获得武将牌前的一张“怒”（可取消不拿）",
								cards: nuCards,
								select: 1,
								ai(button) {
									const c: Card = button.link;
									if (c.name === "sha" || c.name === "tao" || c.name === "jiu") {
										return get.value(c, player) + 4;
									}
									return get.value(c, player);
								},
							})
							.forResult();
						event.result = {
							bool: Boolean(res?.bool && res.links?.length),
							cards: res?.links?.slice() ?? [],
						};
					},
					async content(event, trigger, player) {
						if (!event.cards?.length) {
							return;
						}
						await player.gain({
							cards: event.cards,
							animate: "gain2",
						});
						for (const c of event.cards) {
							c.storage = c.storage || {};
							c.storage.diy_nu_marked = true;
							if (player.getCards("h").includes(c)) {
								player.addGaintag([c], "diy_nu_marked");
							}
						}
					},
				},
				dying: {
					audio: "paoxiao",
					trigger: {
						player: "dying",
					},
					filter(event, player) {
						return !player.storage.diy_chennu_used && player.getExpansions("diy_nu").length > 0;
					},
					check() {
						return true;
					},
					prompt2(event, player) {
						const n = player.getExpansions("diy_nu").length;
						return `获得所有${n}张“怒”并回复${n}点体力，立即结束当前角色的回合并进行一个额外回合（然后删去此项）`;
					},
					async content(event, trigger, player) {
						player.storage.diy_chennu_used = true;
						const nuCards = player.getExpansions("diy_nu");
						const n = nuCards.length;
						if (n > 0) {
							await player.gain({
								cards: nuCards,
								animate: "gain2",
							});
							for (const c of nuCards) {
								c.storage = c.storage || {};
								c.storage.diy_nu_marked = true;
								if (player.getCards("h").includes(c)) {
									player.addGaintag([c], "diy_nu_marked");
								}
							}
							await player.recover(n);
						}
						const phaseEvt = event.getParent("phase");
						if (phaseEvt && phaseEvt.name === "phase") {
							phaseEvt.finish();
							phaseEvt._triggered = null;
							if (Array.isArray(phaseEvt.next)) {
								phaseEvt.next.length = 0;
							}
						}
						player.insertPhase();
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_peidao: {
			audio: "wusheng",
			locked: true,
			mod: {
				attackRange(player, num) {
					return Math.max(num, 3);
				},
			},
			group: ["diy_peidao_chase"],
			subSkill: {
				chase: {
					audio: "diy_peidao",
					trigger: {
						player: "shaMiss",
					},
					direct: true,
					filter(event, player) {
						return Boolean(event.target && event.target.isIn() && player.canUse({ name: "sha" }, event.target, false));
					},
					async content(event, trigger, player) {
						// 若同时装备了真【青龙偃月刀】，本次闪避期间临时屏蔽原版青龙刀触发，避免重复弹窗
						if (player.hasSkill("qinglong_skill")) {
							player.tempBanSkill("qinglong_skill", "shaMissAfter");
						}
						const target = trigger.target;
						const extraCandidates = game.filterPlayer(
							t => t !== player && t !== target && player.canUse({ name: "sha" }, t, false)
						);
						const maxTargets = extraCandidates.length > 0 ? 2 : 1;
						const next = player.chooseToUse(
							`【佩刀】：可对${get.translation(target)}追出一张【杀】${maxTargets > 1 ? "（可额外多指定一名目标）" : ""}`,
							(card, p, evt) => get.name(card, p) === "sha" && lib.filter.cardEnabled(card, p, evt),
							(card, p, t) => {
								if (!p.canUse(card, t, false)) {
									return false;
								}
								if (t === target) {
									return true;
								}
								return ui.selected.targets.includes(target);
							},
							-1
						);
						next.set("selectTarget", [1, maxTargets]);
						next.set("addCount", false);
						next.set("logSkill", "diy_peidao");
						next.set("ai1", (card: Card) => {
							if (get.attitude(player, target) >= 0) {
								return 0;
							}
							if (card.name === "tao") {
								return 0;
							}
							let val = 8 - get.value(card);
							if (get.suit(card, player) === "heart") {
								val += 4;
							}
							if (target.hp <= 2) {
								val += 3;
							}
							if (extraCandidates.some(e => get.attitude(player, e) < 0)) {
								val += 2.5;
							}
							return val;
						});
						next.set("ai2", (t: Player) => {
							if (t === target) {
								return get.effect(t, { name: "sha" }, player, player) + 2;
							}
							return get.attitude(player, t) < 0 ? get.effect(t, { name: "sha" }, player, player) : -5;
						});
						await next.forResult();
					},
				},
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_zhaojia: {
			audio: "wusheng",
			group: ["diy_zhaojia_guard", "diy_zhaojia_counter", "diy_zhaojia_reset"],
			subSkill: {
				reset: {
					trigger: {
						global: "roundStart",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_zhaojia_round_count = 0;
					},
				},
				range: {
					charlotte: true,
					mod: {
						targetInRange() {
							return true;
						},
					},
				},
				guard: {
					audio: "diy_zhaojia",
					trigger: {
						global: "useCardToTarget",
					},
					filter(event, player) {
						if (event.card.name !== "sha" && event.card.name !== "juedou") {
							return false;
						}
						if (!event.target || event.target === player || event.player === player) {
							return false;
						}
						if (event.targets.includes(player)) {
							return false;
						}
						if (get.distance(player, event.target) !== 1) {
							return false;
						}
						return lib.filter.targetEnabled2(event.card, event.player, player);
					},
					async cost(event, trigger, player) {
						const res =
							(await player
								.chooseBool(
									`【招架】：是否代替${get.translation(trigger.target)}成为${get.translation(trigger.player)}使用【${get.translation(trigger.card)}】的目标？`
								)
								.set("ai", () => {
									if (get.attitude(player, trigger.target) <= 0) {
										return false;
									}
									if (player.hp <= 1 && !player.hasCards("h", c => c.name === "tao" || c.name === "jiu")) {
										return false;
									}
									if (trigger.card.name === "sha") {
										// 替队友挡杀还能顺势发动【招架】②摸2反杀
										return trigger.target.hp <= 2 || player.hp >= 3 || (player.storage.diy_zhaojia_round_count || 0) < 2;
									}
									// 决斗仅在队友更危急且自身手牌/杀充足时替挡
									return trigger.target.hp <= 2 && player.countCards("he", c => c.name === "sha" || get.color(c) === "red") >= 2;
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool),
							cost_data: trigger.target,
						};
					},
					async content(event, trigger, player) {
						const oldTarget = trigger.target;
						const parent = trigger.getParent();
						if (Array.isArray(parent?.targets)) {
							const pIdx = parent.targets.indexOf(oldTarget);
							if (pIdx !== -1) {
								parent.targets.splice(pIdx, 1, player);
							}
						}
						if (Array.isArray(trigger.targets)) {
							const tIdx = trigger.targets.indexOf(oldTarget);
							if (tIdx !== -1) {
								trigger.targets.splice(tIdx, 1, player);
							}
						}
						trigger.target = player;
						game.log(player, "代替", oldTarget, "成为了", trigger.card, "的目标");
					},
				},
				counter: {
					audio: "diy_zhaojia",
					trigger: {
						target: "useCardToTargeted",
					},
					filter(event, player) {
						return Boolean(event.card.name === "sha" && event.player && event.player.isIn() && event.player !== player);
					},
					async cost(event, trigger, player) {
						const nextCount = (player.storage.diy_zhaojia_round_count || 0) + 1;
						const res =
							(await player
								.chooseBool(
									`【招架】：是否摸两张牌并对${get.translation(trigger.player)}使用一张【杀】抵消此【杀】？（若造成伤害需弃${nextCount}张牌）`
								)
								.set("ai", () => {
									if (get.attitude(player, trigger.player) > 0) {
										return false;
									}
									if (nextCount <= 2) {
										return true;
									}
									return player.hp <= 2 || player.countCards("h") <= 2;
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool),
						};
					},
					async content(event, trigger, player) {
						const attacker = trigger.player;
						player.storage.diy_zhaojia_round_count = (player.storage.diy_zhaojia_round_count || 0) + 1;
						const x = player.storage.diy_zhaojia_round_count;
						await player.draw(2);
						if (!player.isIn() || !attacker.isIn()) {
							return;
						}

						const dmgBefore = player.getHistory("sourceDamage").length;
						let usedCounter = false;
						let counterCard: any = null;

						player.addTempSkill("diy_zhaojia_range", "useCardToTargetedAfter");
						try {
							const next = player.chooseToUse(
								`【招架】：请对${get.translation(attacker)}使用一张【杀】以抵消原【杀】（取消将自动使用可用【杀】）`,
								(card, p, evt) => get.name(card, p) === "sha" && lib.filter.cardEnabled(card, p, evt),
								(card, p, t) => t === attacker,
								-1
							);
							next.set("addCount", false);
							next.set("ai1", (card: Card) => {
								if (card.name === "tao") {
									return 0.5;
								}
								let score = 9 - get.value(card);
								if (get.suit(card, player) === "heart") {
									score += 4;
								}
								return score;
							});
							next.set("ai2", () => 10);
							const useRes = (await next.forResult()) ?? {};
							if (useRes.bool) {
								usedCounter = true;
								counterCard = useRes.card;
							} else {
								// 防故意不出杀兜底：若存在可用【杀】或【武圣】红牌，系统自动选取一张对原攻击者使用
								const handShas = player.getCards("h", c => c.name === "sha");
								const redCards = player.hasSkill("diy_wusheng") ? player.getCards("he", c => get.color(c) === "red") : [];
								let autoCard: Card | undefined;
								if (handShas.length) {
									autoCard =
										handShas.find(c => get.suit(c, player) === "heart") ||
										handShas.find(c => get.color(c, player) === "black") ||
										handShas[0];
								} else if (redCards.length) {
									const nonTao = redCards.filter(c => c.name !== "tao");
									const pool = nonTao.length ? nonTao : redCards;
									autoCard =
										pool.find(c => get.suit(c, player) === "heart") ||
										pool.find(c => get.suit(c, player) === "diamond") ||
										pool[0];
								}
								if (autoCard) {
									if (autoCard.name === "sha") {
										if (player.canUse(autoCard, attacker, false)) {
											usedCounter = true;
											counterCard = autoCard;
											await player.useCard(autoCard, attacker, false);
										}
									} else {
										const vcard = {
											name: "sha",
											suit: get.suit(autoCard, player),
											number: get.number(autoCard, player),
										};
										if (player.canUse(vcard, attacker, false)) {
											usedCounter = true;
											counterCard = vcard;
											await player.useCard(vcard, [autoCard], attacker, false);
										}
									}
								}
							}
						} finally {
							player.removeSkill("diy_zhaojia_range");
						}

						if (!usedCounter) {
							return;
						}
						// 成功出反击【杀】：立即抵消原【杀】对关羽的结算
						trigger.getParent().excluded.add(player);
						game.log(player, "通过【招架】抵消了", trigger.card);

						// 仅当反击【杀】造成了伤害时，弃置 X 张牌（不足全弃）
						const dealtDamage = player
							.getHistory("sourceDamage")
							.slice(dmgBefore)
							.some(d => d.player === attacker && d.card && (d.card === counterCard || d.card.name === "sha"));
						if (dealtDamage && player.isIn()) {
							const discardable = player.countDiscardableCards(player, "he");
							if (discardable > 0) {
								await player.chooseToDiscard("he", Math.min(x, discardable), true);
							}
						}
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_wusheng: {
			audio: "wusheng",
			enable: ["chooseToUse"],
			position: "he",
			filterCard(card) {
				return get.color(card) === "red";
			},
			viewAs: {
				name: "sha",
			},
			viewAsFilter(player) {
				return player.countCards("he", { color: "red" }) > 0;
			},
			prompt: "将一张红色牌当【杀】使用",
			check(card) {
				const player = get.player();
				if (card.name === "tao") {
					return player.hp <= 2 ? 0 : 3;
				}
				if (card.name === "shan" && player.hp <= 2 && player.countCards("h", { name: "shan" }) <= 1) {
					return 2;
				}
				let score = 6.5 - get.value(card);
				// ♥红牌转化【杀】使用后白嫖摸1，极高优先级
				if (get.suit(card, player) === "heart") {
					score += 4.5;
				} else if (get.suit(card, player) === "diamond") {
					score += 1.5;
				}
				return score;
			},
			mod: {
				targetInRange(card, player) {
					if (card.name === "sha" && get.suit(card, player) === "diamond") {
						return true;
					}
				},
			},
			group: ["diy_wusheng_draw"],
			subSkill: {
				draw: {
					audio: "diy_wusheng",
					trigger: {
						player: "useCardAfter",
					},
					forced: true,
					filter(event, player) {
						return event.card.name === "sha" && get.suit(event.card, player) === "heart";
					},
					async content(event, trigger, player) {
						await player.draw();
					},
				},
			},
			ai: {
				respondSha: true,
				skillTagFilter(player) {
					return player.countCards("he", { color: "red" }) > 0;
				},
				order(item, player) {
					return get.order({ name: "sha" }, player) + 0.2;
				},
			},
		},
	},
	translate: {
		diy_whxh_huangzhong: "黄忠",
		diy_whxh_machao: "马超",
		diy_whxh_zhaoyun: "赵云",
		diy_whxh_zhangfei: "张飞",
		diy_whxh_guanyu: "关羽",
		diy_peidao: "佩刀",
		diy_peidao_info:
			"锁定技，你视为装备【青龙偃月刀】（可与其他武器的效果叠加）。你的【杀】被抵消后，紧接着通过【青龙偃月刀】追出的【杀】可以额外多指定一名目标（须包含原目标；不再加伤，回合内外追刀均生效）。",
		diy_zhaojia: "招架",
		diy_zhaojia_info:
			"①与你距离为1的角色成为【杀】或【决斗】的目标时，你可以代替其成为目标。②你成为【杀】的目标后，你可以摸两张牌，然后须对该【杀】的使用者使用一张【杀】抵消此牌（未主动选择则自动使用一张可用【杀】，无可用【杀】则正常结算原【杀】），若你使用的这张【杀】造成了伤害，你弃置X张牌（X为本轮你发动【招架】②挡刀的次数）。",
		diy_wusheng: "武圣",
		diy_wusheng_info: "你的红色牌可以当【杀】使用，♦【杀】无距离限制，♥【杀】使用后摸一张牌。",
		diy_juejing: "绝境",
		diy_juejing_info:
			"锁定技，你的手牌上限改为你的体力值。你视为拥有【龙胆】（杀闪/桃酒互转）；当你已损失体力值不小于1时，你视为拥有【涯角】；当你已损失体力值不小于2时，【龙胆】升级为【龙魂】（均随已损体力实时变化）。当你的体力值变化后：若为1，你摸一张牌；若为0，你将手牌数调整至4。",
		diy_zy_longdan: "龙胆",
		diy_zy_longdan_info: "你可以将一张【杀】当【闪】、【闪】当【杀】、【桃】当【酒】、【酒】当【桃】使用或打出。",
		diy_zy_yajiao: "涯角",
		diy_zy_yajiao_info:
			"你于回合外使用或打出手牌时，你可以亮出牌堆顶的一张牌，若类别相同则可交给任意一名角色，否则你可以弃置之。",
		diy_zy_longhun: "龙魂",
		diy_zy_longhun_info:
			"你可以将X张同花色牌按以下规则使用或打出：♥当【桃】、♦当火【杀】、♣当【闪】、♠当【无懈可击】（X为你的体力值，至少为1）。",
		diy_powei: "破围",
		diy_powei_info:
			"出牌阶段，若你的体力值大于0，你可以将体力值调整为0并先进行濒死结算；若你存活，你视为使用一张基本牌或普通锦囊牌（基本牌与普通锦囊牌每回合各限一次，可印【桃】【酒】）。",
		diy_paoxiao: "咆哮",
		diy_paoxiao_info:
			"锁定技，你的【杀】无次数限制；当你使用的【杀】被抵消后，你可以选择一项：令你本回合下一张【杀】伤害+1（可叠加），或令你本回合下一张【杀】不可响应。",
		diy_chennu: "嗔怒",
		diy_chennu_info:
			"①你的牌进入弃牌堆时，若未带有“怒”标记，你将其置于武将牌前，称为“怒”（并打上“怒”标记；带“怒”标记的牌真正进入弃牌堆后清除标记）。你的回合开始或结束时，你可以获得一张“怒”。②你进入濒死时，若你武将牌前有“怒”，你可以获得所有“怒”并回复等量体力，立即结束当前角色的回合并进行一个额外回合，然后删去此项。",
		diy_nu: "怒",
		diy_nu_marked: "怒",
		diy_weiqi_card: "威骑",
		diy_weiqi: "威骑",
		diy_weiqi_info:
			"出牌阶段限一次，你可以进行判定并获得判定牌。此牌可以当无距离限制的【杀】使用；本回合你使用【杀】指定目标后，其所有非锁定技失效直到本回合结束，且其需弃置一张与本次判定牌花色相同的牌，否则不能使用【闪】响应此【杀】。",
		diy_feijiang: "飞将",
		diy_feijiang_info:
			"锁定技，你每回合首次造成伤害后，你计算与其他角色的距离永久-1；你每回合首次受到伤害后，你计算与其他角色的距离永久+1（均仅影响你的进攻距离）。当所有其他角色均在你的攻击范围内时，你使用【杀】可以多指定任意个目标，且你可以获得其他角色因【威骑】弃置的牌。",
		diy_whxh_beishi: "备矢",
		diy_whxh_beishi_info:
			"每轮开始时，你可以摸三张牌并将至多五张伤害牌置于武将牌前，称为“矢”。你持有“矢”时，与其他角色计算距离+1。出牌阶段，你可以移去一张“矢”并无距离限制视为使用之（计入次数）。",
		diy_whxh_zhanggong: "张弓",
		diy_whxh_zhanggong_info:
			"锁定技，你每回合使用每种颜色的第一张牌不可响应；若你手牌中两种颜色的牌数相等，你使用伤害牌无次数限制。你使用伤害牌时，你可以弃置至少X张牌（X为本回合此技能发动次数，从1递增），令此牌多指定一个目标或额外结算一次。",
	},
};

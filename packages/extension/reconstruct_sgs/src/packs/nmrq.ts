import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const nmrqPack: PackBundle = {
	sortKey: "reconstruct_sgs_nmrq",
	sortName: "南蛮入侵",
	character: {
		diy_nmrq_wutugu: {
			sex: "male",
			group: "qun",
			hp: 8,
			skills: ["diy_jiabing", "diy_chuanhuo"],
			img: "extension/reconstruct_sgs/image/character/diy_nmrq_wutugu.webp",
		},
		diy_nmrq_zhurong: {
			sex: "female",
			group: "shu",
			hp: 4,
			skills: ["diy_manhou", "diy_feiren"],
			img: "extension/reconstruct_sgs/image/character/diy_nmrq_zhurong.webp",
		},
		diy_nmrq_huaman: {
			sex: "female",
			group: "shu",
			hp: 3,
			skills: ["diy_manyi", "diy_zhanyuan", "diy_souying"],
			img: "extension/reconstruct_sgs/image/character/diy_nmrq_huaman.webp",
		},
		diy_nmrq_menghuo: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_manwang", "diy_fenzheng"],
			img: "extension/reconstruct_sgs/image/character/diy_nmrq_menghuo.webp",
		},
	},
	characterTitle: {
		diy_nmrq_wutugu: "乌戈藤甲",
		diy_nmrq_zhurong: "火神蛮后",
		diy_nmrq_huaman: "薮影战缘",
		diy_nmrq_menghuo: "蛮王纷争",
	},
	skill: {
		// ================= #52 兀突骨 =================
		diy_ran: {
			charlotte: true,
			marktext: "燃",
			intro: {
				name: "燃",
				content: "当前拥有 # 枚“燃”标记（摸牌阶段多摸等量张牌）",
			},
		},
		diy_jiabing: {
			audio: "ranshang",
			locked: true,
			mod: {
				cardEnabled(card) {
					if (get.subtype(card) === "equip2") {
						return false;
					}
				},
				cardUsable(card) {
					if (get.subtype(card) === "equip2") {
						return false;
					}
				},
			},
			group: [
				"diy_jiabing_init",
				"diy_jiabing_tengjia1",
				"diy_jiabing_tengjia2",
				"diy_jiabing_ran",
				"diy_jiabing_draw",
			],
			subSkill: {
				init: {
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						return !player.isDisabled(2) && (event.name !== "phase" || game.phaseNumber === 0);
					},
					async content(event, trigger, player) {
						await player.disableEquip(2);
					},
				},
				tengjia1: {
					audio: "tengjia",
					trigger: {
						target: "useCardToBefore",
					},
					forced: true,
					filter(event, player) {
						if (player.hasSkillTag("unequip2")) {
							return false;
						}
						if (
							event.player?.hasSkillTag("unequip", false, {
								name: event.card ? event.card.name : null,
								target: player,
								card: event.card,
							})
						) {
							return false;
						}
						if (event.card.name === "nanman" || event.card.name === "wanjian") {
							return true;
						}
						return event.card.name === "sha" && !game.hasNature(event.card);
					},
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				tengjia2: {
					audio: "tengjia",
					trigger: {
						player: "damageBegin3",
					},
					forced: true,
					filter(event, player) {
						if (player.hasSkillTag("unequip2")) {
							return false;
						}
						if (
							event.source?.hasSkillTag("unequip", false, {
								name: event.card ? event.card.name : null,
								target: player,
								card: event.card,
							})
						) {
							return false;
						}
						return event.hasNature("fire");
					},
					async content(event, trigger) {
						trigger.num++;
					},
				},
				ran: {
					audio: "ranshang",
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					filter(event) {
						return event.hasNature("fire") && (event.num ?? 0) > 0;
					},
					async content(event, trigger, player) {
						player.addMark("diy_ran", trigger.num);
					},
				},
				draw: {
					audio: "ranshang",
					trigger: {
						player: "phaseDrawBegin2",
					},
					forced: true,
					filter(event, player) {
						return !event.numFixed && player.countMark("diy_ran") > 0;
					},
					async content(event, trigger, player) {
						trigger.num += player.countMark("diy_ran");
					},
				},
			},
			ai: {
				effect: {
					target(card, player, target) {
						if (target.hasSkillTag("unequip2")) {
							return;
						}
						if (player.hasSkillTag("unequip", false, { name: card ? card.name : null, target, card })) {
							return;
						}
						if (card.name === "nanman" || card.name === "wanjian") {
							return "zerotarget";
						}
						if (card.name === "sha" && !game.hasNature(card)) {
							return "zerotarget";
						}
						if (game.hasNature(card, "fire")) {
							return 2;
						}
					},
				},
				threaten: 1.7,
			},
		},
		diy_chuanhuo: {
			audio: "ranshang",
			forced: true,
			locked: true,
			trigger: {
				player: "damageEnd",
			},
			filter(event, player) {
				return event.hasNature("fire") && game.hasPlayer(p => p !== player && get.distance(player, p) === 1);
			},
			async content(event, trigger, player) {
				const validA = game.filterPlayer(p => p !== player && get.distance(player, p) === 1);
				if (!validA.length) {
					return;
				}
				let targetA: Player | undefined = validA[0];
				if (validA.length > 1) {
					const aRes =
						(await player
							.chooseTarget({
								prompt: "传火：选择一名与你距离为1的角色受到1点无来源火焰伤害",
								forced: true,
								filterTarget(card, p, target) {
									return target !== p && get.distance(p, target) === 1;
								},
								ai(target) {
									const att = get.attitude(player, target);
									if (att < 0) {
										return -att * (target.hp <= 2 ? 2.5 : 1.5);
									}
									return -att - (4 - target.hp);
								},
							})
							.forResult()) ?? {};
					if (aRes.bool && aRes.targets?.length) {
						targetA = aRes.targets[0];
					}
				}
				if (!targetA || !targetA.isIn()) {
					return;
				}
				player.line(targetA, "fire");
				await targetA.damage(1, "fire", "nosource");
				if (!targetA.isIn()) {
					return;
				}
				if (!Array.isArray(player.storage.diy_chuanhuo_chosen)) {
					player.storage.diy_chuanhuo_chosen = [];
				}
				const chosenThisTurn: Player[] = player.storage.diy_chuanhuo_chosen;
				const validB = game.filterPlayer(
					p => p !== targetA && get.distance(targetA, p) === 1 && !chosenThisTurn.includes(p)
				);
				const opt1 = "1.令距离为1的角色受1点火焰伤害";
				const opt2 = "2.将【火攻】置于牌堆顶并摸1张牌";
				let pickedOpt = opt2;
				if (validB.length > 0) {
					const ctrlRes =
						(await targetA
							.chooseControl([opt1, opt2])
							.set("prompt", "传火：选择一项执行")
							.set("ai", () => {
								const hasEnemyB = validB.some(p => get.attitude(targetA, p) < 0);
								// 敌方有兀突骨且未传过时，反手烧兀突骨可打 2 点火伤，收益极高
								if (validB.includes(player) && get.attitude(targetA, player) < 0 && player.hp <= 6) {
									return opt1;
								}
								return hasEnemyB ? opt1 : opt2;
							})
							.forResult()) ?? {};
					if (ctrlRes.control === opt1) {
						pickedOpt = opt1;
					}
				}
				if (pickedOpt === opt1 && validB.length > 0) {
					let targetB = validB[0];
					if (validB.length > 1) {
						const bRes =
							(await targetA
								.chooseTarget({
									prompt: "传火：选择一名与你距离为1且本回合未被选过的角色受到1点火焰伤害",
									forced: true,
									filterTarget(card, p, target) {
										return validB.includes(target);
									},
									ai(target) {
										const att = get.attitude(targetA, target);
										if (att >= 0) {
											return -10;
										}
										return (target === player ? 12 : 8) - target.hp;
									},
								})
								.forResult()) ?? {};
						if (bRes.bool && bRes.targets?.length) {
							targetB = bRes.targets[0];
						}
					}
					chosenThisTurn.add(targetB);
					if (targetB && targetB.isIn()) {
						await targetB.damage(1, "fire", "nosource");
					}
				} else {
					const suit = Math.random() < 0.5 ? "heart" : "diamond";
					const num = Math.floor(Math.random() * 13) + 1;
					const huogong = game.createCard2("huogong", suit, num);
					ui.cardPile.insertBefore(huogong, ui.cardPile.firstChild);
					game.updateRoundNumber();
					game.log(targetA, "将一张", huogong, "加入游戏并置于了牌堆顶");
					if (targetA.isIn()) {
						await targetA.draw(1);
					}
				}
			},
			group: ["diy_chuanhuo_clear"],
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_chuanhuo_chosen = [];
					},
				},
			},
			ai: {
				threaten: 1.6,
			},
		},

		// ================= #53 祝融 =================
		diy_manhou: {
			audio: "juxiang",
			locked: true,
			group: ["diy_manhou_immune", "diy_manhou_gain", "diy_manhou_recover"],
			subSkill: {
				immune: {
					audio: "juxiang",
					trigger: {
						target: "useCardToBefore",
					},
					forced: true,
					filter(event) {
						return event.card.name === "nanman";
					},
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				gain: {
					audio: "juxiang",
					trigger: {
						global: "useCardAfter",
					},
					filter(event) {
						return event.card.name === "nanman" && (event.cards ?? []).some((c: Card) => get.position(c, true) === "d");
					},
					check() {
						return true;
					},
					prompt2: "获得弃牌堆中此【南蛮入侵】对应的实体牌",
					async content(event, trigger, player) {
						const remain = (trigger.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
						if (remain.length) {
							await player.gain(remain, "gain2");
						}
					},
				},
				recover: {
					audio: "juxiang",
					trigger: {
						global: "recoverAfter",
					},
					forced: true,
					filter(event) {
						return Boolean(event.getParent("useCard", true)?.card?.name === "nanman");
					},
					async content(event, trigger, player) {
						await player.draw(1);
					},
				},
			},
			ai: {
				effect: {
					target(card) {
						if (card.name === "nanman") {
							return "zerotarget";
						}
					},
				},
				threaten: 1.8,
			},
		},
		diy_feiren: {
			audio: "lieren",
			trigger: {
				global: "damageEnd",
			},
			filter(event, player) {
				const target = event.player;
				if (!target || !target.isIn() || target === player) {
					return false;
				}
				if (_status.currentPhase === target) {
					return false;
				}
				const used: Player[] = player.storage.diy_feiren_targets ?? [];
				if (used.includes(target)) {
					return false;
				}
				return player.canCompare(target);
			},
			check(event, player) {
				const target = event.player;
				if (get.attitude(player, target) >= 0) {
					return false;
				}
				const maxNum = Math.max(...player.getCards("h").map(c => get.number(c) || 0), 0);
				if (target.hp <= 1) {
					return maxNum >= 6;
				}
				return maxNum >= 9 || player.countCards("h") >= 3;
			},
			prompt2(event) {
				return `与${get.translation(event.player)}拼点：若赢，视为对其使用一张无距离限制的【杀】，若其因此死亡则获得其所有牌`;
			},
			async content(event, trigger, player) {
				const target: Player = trigger.player;
				if (!Array.isArray(player.storage.diy_feiren_targets)) {
					player.storage.diy_feiren_targets = [];
				}
				player.storage.diy_feiren_targets.add(target);
				const { bool } = (await player.chooseToCompare(target).forResult()) ?? {};
				if (bool && player.isIn() && target.isIn()) {
					const useNext = player.useCard({ name: "sha", isCard: true }, target, false);
					(useNext as any)._diyFeirenOwner = player;
					await useNext;
				}
			},
			group: ["diy_feiren_kill", "diy_feiren_clear"],
			subSkill: {
				kill: {
					trigger: {
						global: "dieBegin",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						const useEvt = event.getParent?.("useCard");
						return Boolean(useEvt && (useEvt as any)._diyFeirenOwner === player && event.player.countCards("he") > 0);
					},
					async content(event, trigger, player) {
						const cards = trigger.player.getCards("he");
						if (cards.length && player.isIn()) {
							await player.gain(cards, trigger.player, "giveAuto");
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_feiren_targets = [];
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},

		// ================= #54 花鬘 =================
		diy_zhanyuan_mark: {
			charlotte: true,
			mark: true,
			marktext: "缘",
			intro: {
				name: "战缘",
				content: "受花鬘【蛮裔】保护，【南蛮入侵】对你无效",
			},
		},
		diy_manyi: {
			audio: "juxiang",
			locked: true,
			trigger: {
				global: "useCardToBefore",
			},
			forced: true,
			filter(event, player) {
				if (event.card.name !== "nanman") {
					return false;
				}
				return event.target === player || event.target === player.storage.diy_zhanyuan_target;
			},
			async content(event, trigger) {
				trigger.cancel();
			},
			ai: {
				effect: {
					target(card) {
						if (card.name === "nanman") {
							return "zerotarget";
						}
					},
				},
				threaten: 1.5,
			},
		},
		diy_zhanyuan: {
			audio: "manyi",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return player.countCards("h") > 0 && game.hasPlayer(p => p !== player);
			},
			filterTarget: lib.filter.notMe,
			async content(event, trigger, player) {
				const target: Player | undefined = event.targets?.[0];
				if (!target || !target.isIn()) {
					return;
				}
				const prevTarget: Player | undefined = player.storage.diy_zhanyuan_target;
				if (prevTarget && prevTarget !== target && prevTarget.hasSkill("diy_zhanyuan_mark")) {
					prevTarget.removeSkill("diy_zhanyuan_mark");
				}
				player.storage.diy_zhanyuan_target = target;
				target.addSkill("diy_zhanyuan_mark");
				game.log(player, "选择", target, "作为“战缘”角色");

				const handCards = player.getCards("h").slice();
				const targets = game.filterPlayer(p => p !== player);
				if (handCards.length && targets.length) {
					await player.useCard({ name: "nanman" }, handCards, targets, false);
				}
				if (player.isIn()) {
					await player.draw(2);
				}
				if (target.isIn()) {
					await target.draw(2);
				}
			},
			ai: {
				order: 3.5,
				result: {
					target(player, target) {
						if (get.attitude(player, target) <= 0) {
							return 0;
						}
						// 手牌数 <= 3 或手牌多为低价值牌时果断全手牌转南蛮+双摸2
						const h = player.countCards("h");
						const keptHigh = player.getCards("h", c => ["tao", "wuzhong", "shunshou"].includes(c.name)).length;
						if (h > 4 && keptHigh >= 2) {
							return 0;
						}
						return 2.5 + (target.hp <= 2 ? 1.5 : 0);
					},
				},
				threaten: 1.9,
			},
		},
		diy_souying: {
			audio: "souying",
			usable: 1,
			trigger: {
				player: "useCard",
				target: "useCardToTargeted",
			},
			filter(event, player) {
				if (player.countDiscardableCards(player, "he") <= 0) {
					return false;
				}
				const useEvt = event.name === "useCard" ? event : event.getParent?.("useCard");
				if (!useEvt) {
					return false;
				}
				// 必须不是本回合使用的第一张牌
				const hist = game.getGlobalHistory("useCard");
				if (hist.indexOf(useEvt) <= 0) {
					return false;
				}
				// 防止同一次 useCard 重复触发
				if ((useEvt as any)._diySouyingTriggered?.includes(player)) {
					return false;
				}
				if (event.name === "useCard") {
					return Boolean(event.targets?.some((t: Player) => t !== player));
				}
				return Boolean(event.player && event.player !== player);
			},
			async cost(event, trigger, player) {
				const isSelfUse = trigger.name === "useCard";
				const card = trigger.card;
				const { bool, cards } =
					(await player
						.chooseToDiscard({
							position: "he",
							selectCard: 1,
							chooseonly: true,
							prompt: isSelfUse
								? `薮影：可弃置一张牌，待【${get.translation(card)}】结算完成后若仍在弃牌堆则获得之`
								: `薮影：可弃置一张牌，选择获得【${get.translation(card)}】或令此牌对你无效`,
							ai(c) {
								if (isSelfUse) {
									// 自己对他人使用高价值牌（顺手/过拆/决斗/南蛮）时弃废牌收回
									const v = get.value(card, player);
									return v >= 6 ? 7.5 - get.value(c, player) : 0;
								}
								const eff = get.effect(player, card, trigger.player, player);
								if (eff < 0) {
									return 8.5 - get.value(c, player);
								}
								return get.value(card, player) >= 7 ? 6.5 - get.value(c, player) : 0;
							},
						})
						.forResult()) ?? {};
				event.result = { bool: Boolean(bool && cards?.length), cards: cards ?? [] };
			},
			async content(event, trigger, player) {
				const useEvt = trigger.name === "useCard" ? trigger : trigger.getParent?.("useCard");
				if (!useEvt) {
					return;
				}
				(useEvt as any)._diySouyingTriggered ??= [];
				(useEvt as any)._diySouyingTriggered.add(player);

				if (event.cards?.length) {
					await player.discard(event.cards);
				}
				if (!player.isIn()) {
					return;
				}
				const isSelfUse = trigger.name === "useCard";
				const opt1 = "1.结算完成后若在弃牌堆则获得之";
				const opt2 = "2.令此牌对你无效";
				let chosen = opt1;
				if (!isSelfUse) {
					const ctrlRes =
						(await player
							.chooseControl([opt1, opt2])
							.set("prompt", `薮影：对【${get.translation(trigger.card)}】选择一项`)
							.set("ai", () => {
								const eff = get.effect(player, trigger.card, trigger.player, player);
								return eff < 0 ? opt2 : opt1;
							})
							.forResult()) ?? {};
					if (ctrlRes.control === opt2) {
						chosen = opt2;
					}
				}
				if (chosen === opt2 && !isSelfUse) {
					useEvt.excluded.add(player);
					game.log(player, "发动【薮影】令", trigger.card, "对自己无效");
				} else {
					(useEvt as any)._diySouyingClaimers ??= [];
					(useEvt as any)._diySouyingClaimers.add(player);
				}
			},
			group: ["diy_souying_claim"],
			subSkill: {
				claim: {
					trigger: {
						global: "useCardAfter",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						return Boolean((event as any)._diySouyingClaimers?.includes(player));
					},
					async content(event, trigger, player) {
						const remain = (trigger.cards ?? []).filter((c: Card) => get.position(c, true) === "d");
						if (remain.length && player.isIn()) {
							await player.gain(remain, "gain2");
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= #55 孟获 =================
		diy_manwang: {
			audio: "huoshou",
			locked: true,
			group: ["diy_manwang_immune", "diy_manwang_damage"],
			subSkill: {
				immune: {
					audio: "huoshou",
					trigger: {
						target: "useCardToBefore",
					},
					forced: true,
					filter(event) {
						return event.card.name === "nanman";
					},
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				damage: {
					audio: "zaiqi",
					trigger: {
						source: "damageSource",
					},
					forced: true,
					filter(event) {
						return event.card?.name === "nanman";
					},
					async content(event, trigger, player) {
						const cards: Card[] = get.cards(3);
						if (!cards.length) {
							return;
						}
						await game.cardsGotoOrdering(cards);
						await player.showCards(cards, "蛮王：亮出牌堆顶三张牌");
						const hearts = cards.filter(c => get.suit(c) === "heart");
						const rest = cards.filter(c => get.suit(c) !== "heart");
						if (hearts.length) {
							await game.cardsDiscard(hearts);
							if (player.isIn() && player.isDamaged()) {
								await player.recover(hearts.length);
							}
						}
						if (rest.length && player.isIn()) {
							const { bool, links } =
								(await player
									.chooseCardButton(rest, "蛮王：你可以获得剩余牌中的一张（点击取消不拿）", false)
									.set("ai", (button: any) => get.value(button.link, player))
									.forResult()) ?? {};
							if (bool && links?.length) {
								const picked: Card = links[0];
								rest.remove(picked);
								await player.gain(picked, "gain2");
							}
						}
						const leftover = rest.filter(c => get.position(c, true) === "o");
						if (leftover.length) {
							await game.cardsDiscard(leftover);
						}
					},
				},
			},
			ai: {
				effect: {
					target(card) {
						if (card.name === "nanman") {
							return "zerotarget";
						}
					},
				},
				threaten: 1.9,
			},
		},
		diy_fenzheng: {
			audio: "zaiqi",
			enable: "phaseUse",
			filter(event, player) {
				const used: string[] = player.storage.diy_fenzheng_used ?? [];
				if (used.length >= 2 || player.hp <= 0) {
					return false;
				}
				const can1 = !used.includes("loseHp");
				const can2 = !used.includes("nanman") && player.countCards("h") >= player.hp && game.hasPlayer(p => p !== player);
				return can1 || can2;
			},
			async content(event, trigger, player) {
				if (!Array.isArray(player.storage.diy_fenzheng_used)) {
					player.storage.diy_fenzheng_used = [];
				}
				const used: string[] = player.storage.diy_fenzheng_used;
				const opt1 = "1.失去1点体力，获得至多已损体力名其他角色各1张手牌";
				const opt2 = `2.将${player.hp}张手牌当【南蛮入侵】使用`;
				const controls: string[] = [];
				if (!used.includes("loseHp") && player.hp > 0) {
					controls.push(opt1);
				}
				if (!used.includes("nanman") && player.hp > 0 && player.countCards("h") >= player.hp && game.hasPlayer(p => p !== player)) {
					controls.push(opt2);
				}
				if (!controls.length) {
					return;
				}
				let chosen = controls[0];
				if (controls.length > 1) {
					const ctrlRes =
						(await player
							.chooseControl(controls)
							.set("prompt", "纷争：选择一项未发动过的效果")
							.set("ai", () => {
								// 先失 1 血顺牌（同时降低体力值，让紧接着项②开南蛮所需手牌更少！），但 1 血无桃不自杀
								const hasHeal = player.hasCards("h", c => c.name === "tao" || c.name === "jiu");
								const enemyWithHand = game.filterPlayer(p => p !== player && get.attitude(player, p) < 0 && p.countCards("h") > 0).length;
								if (player.hp >= 2 && enemyWithHand > 0) {
									return opt1;
								}
								if (player.hp === 1 && !hasHeal) {
									return opt2;
								}
								return opt2;
							})
							.forResult()) ?? {};
					if (ctrlRes.control && controls.includes(ctrlRes.control)) {
						chosen = ctrlRes.control;
					}
				}
				if (chosen === opt1) {
					used.add("loseHp");
					await player.loseHp(1);
					if (!player.isIn()) {
						return;
					}
					const x = player.getDamagedHp();
					const validTargets = game.filterPlayer(p => p !== player && p.countCards("h") > 0);
					if (x > 0 && validTargets.length > 0) {
						const tRes =
							(await player
								.chooseTarget({
									prompt: `纷争：选择至多${x}名其他角色，各获得其一张手牌`,
									selectTarget: [1, Math.min(x, validTargets.length)],
									filterTarget(card, p, target) {
										return target !== p && target.countCards("h") > 0;
									},
									ai(target) {
										const att = get.attitude(player, target);
										return att < 0 ? -att * (2 + Math.min(3, target.countCards("h"))) : 0;
									},
								})
								.forResult()) ?? {};
						if (tRes.bool && tRes.targets?.length) {
							const sorted = tRes.targets.slice().sortBySeat();
							for (const t of sorted) {
								if (player.isIn() && t.isIn() && t.countCards("h") > 0) {
									await player.gainPlayerCard(t, "h", true);
								}
							}
						}
					}
				} else {
					used.add("nanman");
					const need = player.hp;
					if (need <= 0 || player.countCards("h") < need) {
						return;
					}
					const cRes =
						(await player
							.chooseCard("h", need, true, `纷争：选择${need}张手牌当【南蛮入侵】使用`)
							.set("ai", (c: Card) => 8 - get.value(c, player))
							.forResult()) ?? {};
					if (cRes.bool && cRes.cards?.length === need && player.isIn()) {
						const targets = game.filterPlayer(p => p !== player);
						if (targets.length) {
							await player.useCard({ name: "nanman" }, cRes.cards, targets, false);
						}
					}
				}
			},
			group: ["diy_fenzheng_clear"],
			subSkill: {
				clear: {
					trigger: {
						player: ["phaseUseEnd", "phaseAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_fenzheng_used = [];
					},
				},
			},
			ai: {
				order: 7.5,
				result: {
					player(player) {
						const used: string[] = player.storage.diy_fenzheng_used ?? [];
						if (used.length >= 2 || player.hp <= 0) {
							return 0;
						}
						const can1 = !used.includes("loseHp") && player.hp >= 2 && game.hasPlayer(p => p !== player && get.attitude(player, p) < 0 && p.countCards("h") > 0);
						if (can1) {
							return 2.2;
						}
						if (!used.includes("nanman") && player.countCards("h") >= player.hp) {
							// 若队友是祝融或花鬘，开南蛮收益极大
							const hasNanmanAlly = game.hasPlayer(
								p => p !== player && get.attitude(player, p) > 0 && (p.hasSkill("diy_manhou") || p.hasSkill("diy_manyi"))
							);
							if (hasNanmanAlly || player.hp <= 3) {
								return 1.8;
							}
						}
						return 0;
					},
				},
				threaten: 2.0,
			},
		},
	},
	translate: {
		diy_nmrq_wutugu: "兀突骨",
		diy_nmrq_zhurong: "祝融",
		diy_nmrq_huaman: "花鬘",
		diy_nmrq_menghuo: "孟获",
		diy_ran: "燃",
		diy_jiabing: "甲兵",
		diy_jiabing_init: "甲兵",
		diy_jiabing_tengjia1: "甲兵",
		diy_jiabing_tengjia2: "甲兵",
		diy_jiabing_ran: "甲兵",
		diy_jiabing_draw: "甲兵",
		diy_jiabing_info:
			"锁定技，你视为装备着【藤甲】且不可脱下和使用其他防具；每当你受到1点火焰伤害后，你获得1枚“燃”标记；摸牌阶段，你多摸X张牌（X为“燃”标记数）。",
		diy_chuanhuo: "传火",
		diy_chuanhuo_info:
			"锁定技，当你受到火焰伤害后，你令一名与你距离为1的角色受到1点无来源的火焰伤害，然后其选择一项：1.令一名与其距离为1且本回合以此法未被选择过的角色（可先选择一次兀突骨）受到1点无来源的火焰伤害；2.将一张【火攻】加入游戏并置于牌堆顶，然后摸一张牌。",
		diy_manhou: "蛮后",
		diy_manhou_immune: "蛮后",
		diy_manhou_gain: "蛮后",
		diy_manhou_recover: "蛮后",
		diy_manhou_info:
			"锁定技，【南蛮入侵】对你无效；当场上的【南蛮入侵】结算完成后，若其对应的实体牌仍在弃牌堆中，你可以获得之；【南蛮入侵】结算期间，每当场上有角色回复体力后，你摸一张牌。",
		diy_feiren: "飞刃",
		diy_feiren_kill: "飞刃",
		diy_feiren_info:
			"每回合每名角色限一次，一名角色于其回合外受到伤害后，你可以与其拼点：若你赢，你视为对其使用一张无距离限制的【杀】，若其因此死亡，你获得其所有牌（手牌与装备区）。",
		diy_zhanyuan_mark: "战缘",
		diy_manyi: "蛮裔",
		diy_manyi_info: "锁定技，【南蛮入侵】对你与你【战缘】选择的角色无效。",
		diy_zhanyuan: "战缘",
		diy_zhanyuan_info:
			"出牌阶段限一次，你可以选择一名其他角色（替代此前的“战缘”角色，持续至下次发动本技能），然后将你的所有手牌当一张【南蛮入侵】使用，并与其各摸两张牌。",
		diy_souying: "薮影",
		diy_souying_claim: "薮影",
		diy_souying_info:
			"每回合限一次，当你对其他角色或其他角色对你使用牌时，若此牌不是本回合使用的第一张牌，你可以弃置一张牌并选择一项：1.此牌结算完成后，若仍在弃牌堆中，你获得之；2.令此牌对你无效（仅限其他角色对你使用牌时）。",
		diy_manwang: "蛮王",
		diy_manwang_immune: "蛮王",
		diy_manwang_damage: "蛮王",
		diy_manwang_info:
			"锁定技，【南蛮入侵】对你无效；每当有角色受到你使用的【南蛮入侵】造成的伤害后，你亮出牌堆顶三张牌，弃置其中的红桃牌并回复等量体力，然后你可以获得剩余牌中的一张，其余置入弃牌堆。",
		diy_fenzheng: "纷争",
		diy_fenzheng_info:
			"出牌阶段，你可以选择一项未发动过的效果：①失去1点体力，然后获得至多X名其他角色各一张手牌（X为你已损失的体力值）；②将你当前体力值张手牌当一张【南蛮入侵】使用。两项均发动后，此技能本回合失效。",
	},
};

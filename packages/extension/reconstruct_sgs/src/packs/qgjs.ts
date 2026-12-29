import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

async function executeTianxiangJudge(player: Player): Promise<void> {
	const jRes =
		(await player
			.judge(card => {
				const s = get.suit(card, player);
				if (s === "heart") {
					return 3;
				}
				if (s === "club") {
					return 2;
				}
				return 0;
			})
			.set("judge2", res => res.bool)
			.forResult()) ?? {};
	const jSuit: string = jRes.suit || (jRes.card ? get.suit(jRes.card, player) : "");
	if (!player.isIn()) {
		return;
	}
	if (jSuit === "heart") {
		player.storage.diy_qgjs_hongyan_x = 3;
		// 判定为红桃重置观看数为3，若仅因 X===0 导致的本回合失效则同步恢复
		if (!player.storage.diy_qgjs_tianxiang_club_disabled) {
			player.storage.diy_qgjs_tianxiang_disabled = false;
		}
		player.markSkill("diy_qgjs_hongyan");
		game.log(player, "【天香】判定为红桃，重置【红颜】本回合观看牌数为3");
	} else if (jSuit === "club") {
		player.storage.diy_qgjs_tianxiang_disabled = true;
		player.storage.diy_qgjs_tianxiang_club_disabled = true;
		const discardCards: Card[] = [];
		game.getGlobalHistory("cardMove", evt => {
			if (evt.name === "lose" && evt.to === "discardPile" && Array.isArray(evt.cards)) {
				for (const c of evt.cards) {
					if (c && get.position(c, true) === "d") {
						discardCards.add(c);
					}
				}
			} else if (evt.name === "cardsDiscard" && Array.isArray(evt.cards)) {
				for (const c of evt.cards) {
					if (c && get.position(c, true) === "d") {
						discardCards.add(c);
					}
				}
			}
		});
		if (discardCards.length) {
			const pickRes =
				(await player
					.chooseCardButton({
						prompt: "天香：判定为梅花，选择获得本回合进入弃牌堆的至多两张牌（本回合【天香】失效）",
						cards: discardCards,
						select: [1, Math.min(2, discardCards.length)],
						ai(button) {
							return get.value(button.link, player);
						},
					})
					.forResult()) ?? {};
			if (pickRes.bool && pickRes.links?.length && player.isIn()) {
				await player.gain(pickRes.links, "gain2");
			}
		}
		game.log(player, "【天香】判定为梅花，本回合【天香】失效");
	}
}

export const qgjsPack: PackBundle = {
	sortKey: "reconstruct_sgs_qgjs",
	sortName: "倾国绝色",
	character: {
		diy_qgjs_daqiao: {
			sex: "female",
			group: "wu",
			hp: 3,
			skills: ["diy_qgjs_guose", "diy_qgjs_wanzhuan"],
			img: "extension/reconstruct_sgs/image/character/diy_qgjs_daqiao.webp",
		},
		diy_qgjs_xiaoqiao: {
			sex: "female",
			group: "wu",
			hp: 3,
			skills: ["diy_qgjs_hongyan", "diy_qgjs_tianxiang"],
			img: "extension/reconstruct_sgs/image/character/diy_qgjs_xiaoqiao.webp",
		},
		diy_qgjs_caiwenji: {
			sex: "female",
			group: "qun",
			hp: 3,
			skills: ["diy_qgjs_hujia", "diy_qgjs_beishuang", "diy_qgjs_shufen"],
			img: "extension/reconstruct_sgs/image/character/diy_qgjs_caiwenji.webp",
		},
		diy_cwwz_zhenji: {
			sex: "female",
			group: "wei",
			hp: 3,
			skills: ["diy_luoshen", "diy_qingcheng"],
			img: "extension/reconstruct_sgs/image/character/diy_cwwz_zhenji.webp",
		},
	},
	characterTitle: {
		diy_qgjs_daqiao: "矜持之花",
		diy_qgjs_xiaoqiao: "矫情之花",
		diy_qgjs_caiwenji: "悲笳霜雪",
		diy_cwwz_zhenji: "洛水倾城",
	},
	card: {
		diy_qgjs_guose_card: {
			type: "delay",
			enable: false,
			judge() {
				return 0;
			},
			effect() {},
			ai: {
				basic: {
					useful: 0,
					value: 0,
				},
			},
		},
	},
	skill: {
		// 全局静默护航：【国色】置入判定区的占位牌在判定阶段跳过、不触发判定结算
		_diy_qgjs_guose_skip: {
			trigger: {
				global: ["phaseJudgeBefore", "executeDelayCardEffectBefore", "phaseJudgeAfter"],
			},
			forced: true,
			silent: true,
			filter(event, player) {
				if (event.name === "phaseJudge" && event.player === player) {
					const js = player.getCards("j");
					if (event.triggername === "phaseJudgeBefore") {
						return js.length > 0 && js.every(c => c.name === "diy_qgjs_guose_card");
					}
					return Boolean((event as any)._diyGuoseRestore?.length);
				}
				if (event.name === "executeDelayCardEffect" && event.player === player) {
					return event.card?.name === "diy_qgjs_guose_card";
				}
				return false;
			},
			async content(event, trigger, player) {
				if (event.triggername === "phaseJudgeBefore") {
					trigger.cancel();
					return;
				}
				if (event.triggername === "executeDelayCardEffectBefore") {
					trigger.cancel();
					const pj: any = trigger.getParent("phaseJudge");
					if (pj) {
						if (!Array.isArray(pj._diyGuoseRestore)) {
							pj._diyGuoseRestore = [];
						}
						const origCards: Card[] = trigger.cards?.length ? trigger.cards.slice() : trigger.card?.cards?.slice() ?? [];
						if (origCards.length) {
							pj._diyGuoseRestore.push({
								suit: trigger.card.suit || get.suit(origCards[0]),
								number: trigger.card.number || get.number(origCards[0]),
								cards: origCards,
							});
						}
					}
					return;
				}
				if (event.triggername === "phaseJudgeAfter") {
					const list: Array<{ suit: string; number: number; cards: Card[] }> = (trigger as any)._diyGuoseRestore ?? [];
					delete (trigger as any)._diyGuoseRestore;
					for (const item of list) {
						const valid = item.cards.filter(c => ["o", "d"].includes(get.position(c, true)));
						if (valid.length && player.isIn() && !player.isDisabledJudge()) {
							await player.addJudge({ name: "diy_qgjs_guose_card", suit: item.suit, number: item.number }, valid);
						}
					}
				}
			},
		},

		// ================= 大乔 =================
		diy_qgjs_guose: {
			audio: "guose",
			enable: "phaseUse",
			position: "he",
			selectCard: 1,
			filter(event, player) {
				const used: string[] = player.storage.diy_qgjs_guose_suits ?? [];
				return (
					player.hasCard(c => !used.includes(get.suit(c)), "he") &&
					game.hasPlayer(p => !p.isDisabledJudge())
				);
			},
			filterCard(card, player) {
				const used: string[] = player.storage.diy_qgjs_guose_suits ?? [];
				return !used.includes(get.suit(card));
			},
			selectTarget: 1,
			filterTarget(card, player, target) {
				return !target.isDisabledJudge();
			},
			check(card) {
				const player = get.player();
				// 优先把普通/低价值牌贴入判定区换 1 牌并触发【婉转】花色联动
				const suit = get.suit(card);
				const hasSameSuitPlayable = player.hasCard(
					c => c !== card && get.suit(c) === suit && (get.type(c) === "basic" || get.type(c) === "trick"),
					"h"
				);
				return (hasSameSuitPlayable ? 8.5 : 6.5) - get.value(card, player);
			},
			async content(event, trigger, player) {
				const card: Card | undefined = event.cards?.[0];
				const target: Player | undefined = event.targets?.[0];
				if (!card || !target || !target.isIn()) {
					return;
				}
				const suit = get.suit(card);
				const num = get.number(card);
				if (!Array.isArray(player.storage.diy_qgjs_guose_suits)) {
					player.storage.diy_qgjs_guose_suits = [];
				}
				player.storage.diy_qgjs_guose_suits.add(suit);
				await target.addJudge({ name: "diy_qgjs_guose_card", suit, number: num }, [card]);
				if (player.isIn()) {
					await player.draw(1);
				}
			},
			group: ["diy_qgjs_guose_clear", "diy_qgjs_guose_take"],
			subSkill: {
				clear: {
					trigger: {
						player: "phaseUseAfter",
					},
					forced: true,
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_qgjs_guose_suits = [];
					},
				},
				take: {
					audio: "guose",
					trigger: {
						global: "phaseBegin",
					},
					filter(event, player) {
						return event.player && event.player.isIn() && event.player.countCards("j") > 0;
					},
					async cost(event, trigger, player) {
						const actor: Player = trigger.player;
						const { bool } =
							(await actor
								.chooseBool("国色：是否获得你判定区内的所有牌？")
								.set("ai", () => {
									const js = actor.getCards("j");
									// 有真实乐/兵/闪电时基本必拿；仅有国色占位牌也相当于免费拿手牌
									return js.length > 0;
								})
								.forResult()) ?? {};
						event.result = { bool: Boolean(bool) };
					},
					async content(event, trigger, player) {
						const actor: Player = trigger.player;
						const js = actor.getCards("j");
						if (js.length && actor.isIn()) {
							await actor.gain(js, "gain2");
						}
					},
				},
			},
			ai: {
				order: 8.2,
				result: {
					target(player, target) {
						const card = ui.selected.cards[0];
						if (!card) {
							return 0;
						}
						const suit = get.suit(card);
						const att = get.attitude(player, target);
						// 对队友挂红桃（摸牌）或帮队友下回合收牌；对敌方挂黑桃/梅花/方块配合【婉转】
						if (suit === "heart") {
							return att > 0 ? 2.5 : -0.5;
						}
						if (att < 0) {
							return suit === "spade" || suit === "diamond" ? -3.0 : -2.2;
						}
						return 0;
					},
				},
				threaten: 1.9,
			},
		},
		diy_qgjs_wanzhuan: {
			audio: "liuli",
			trigger: {
				player: "useCardToPlayered",
			},
			filter(event, player) {
				const type = get.type(event.card);
				if (type !== "basic" && type !== "trick") {
					return false;
				}
				const target: Player | undefined = event.target;
				if (!target || !target.isIn()) {
					return false;
				}
				const suit = get.suit(event.card, player);
				if (!suit || suit === "none") {
					return false;
				}
				return target.getCards("j").some(c => get.suit(c) === suit);
			},
			async cost(event, trigger, player) {
				const target: Player = trigger.target;
				const suit = get.suit(trigger.card, player);
				const suitDesc: Record<string, string> = {
					heart: `令${get.translation(target)}摸一张牌`,
					diamond: `令此牌对${get.translation(target)}额外结算一次`,
					club: `令${get.translation(target)}横置`,
					spade: `令${get.translation(target)}判定，若为黑色受到1点雷电伤害`,
				};
				const { bool } =
					(await player
						.chooseBool(`婉转：是否发动并${suitDesc[suit] || ""}？`)
						.set("ai", () => {
							const att = get.attitude(player, target);
							if (suit === "heart") {
								return att > 0;
							}
							if (suit === "diamond") {
								const eff = get.effect(target, trigger.card, player, player);
								return eff > 0;
							}
							if (suit === "club") {
								return att < 0 && !target.isLinked();
							}
							if (suit === "spade") {
								return att < 0;
							}
							return false;
						})
						.forResult()) ?? {};
				event.result = { bool: Boolean(bool) };
			},
			async content(event, trigger, player) {
				const target: Player = trigger.target;
				const suit = get.suit(trigger.card, player);
				if (!target.isIn()) {
					return;
				}
				if (suit === "heart") {
					await target.draw(1);
				} else if (suit === "diamond") {
					const parent = trigger.getParent();
					if (parent) {
						if (parent.targets?.length === 1) {
							parent.effectCount = (parent.effectCount ?? 1) + 1;
						} else if (Array.isArray(parent.targets)) {
							const idx = parent.targets.indexOf(target);
							if (idx >= 0) {
								parent.targets.splice(idx + 1, 0, target);
							}
						}
					}
				} else if (suit === "club") {
					if (!target.isLinked()) {
						await target.link(true);
					}
				} else if (suit === "spade") {
					const jRes =
						(await target
							.judge(card => (get.color(card) === "black" ? -2 : 1))
							.set("judge2", res => res.bool)
							.forResult()) ?? {};
					if (jRes.color === "black" && target.isIn()) {
						await target.damage(1, "thunder", player);
					}
				}
			},
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 小乔 =================
		diy_qgjs_hongyan: {
			audio: "hongyan",
			locked: true,
			mark: true,
			marktext: "颜",
			intro: {
				name: "红颜",
				content(storage, player) {
					const x = player.storage.diy_qgjs_hongyan_x ?? 3;
					return `本回合判定前可观看牌堆顶 ${x} 张牌并获得其中一张（其余置底）`;
				},
				markcount(storage, player) {
					return player.storage.diy_qgjs_hongyan_x ?? 3;
				},
			},
			mod: {
				suit(card, suit) {
					if (suit === "spade") {
						return "heart";
					}
				},
			},
			trigger: {
				player: "judgeBefore",
			},
			forced: true,
			filter(event, player) {
				const x = player.storage.diy_qgjs_hongyan_x ?? 3;
				return x > 0 && ui.cardPile.childNodes.length > 0;
			},
			async content(event, trigger, player) {
				const x = player.storage.diy_qgjs_hongyan_x ?? 3;
				const lookNum = Math.min(x, ui.cardPile.childNodes.length);
				if (lookNum <= 0) {
					return;
				}
				const peeked = get.cards(lookNum);
				let picked = peeked[0];
				if (peeked.length > 1) {
					const pickRes =
						(await player
							.chooseCardButton({
								prompt: `红颜：观看牌堆顶${lookNum}张牌，选择获得其中一张（其余置于牌堆底）`,
								cards: peeked,
								select: 1,
								forced: true,
								ai(button) {
									const c: Card = button.link;
									let v = get.value(c, player);
									if (get.color(c, player) === "red") {
										v += 1.2;
									}
									return v;
								},
							})
							.forResult()) ?? {};
					if (pickRes.bool && pickRes.links?.length) {
						picked = pickRes.links[0];
					}
				}
				const rest = peeked.filter(c => c !== picked);
				for (const c of rest) {
					ui.cardPile.appendChild(c);
				}
				if (picked && player.isIn()) {
					await player.gain([picked], "gain2");
				}
				const nextX = Math.max(0, x - 1);
				player.storage.diy_qgjs_hongyan_x = nextX;
				if (nextX === 0) {
					player.storage.diy_qgjs_tianxiang_disabled = true;
				}
				player.markSkill("diy_qgjs_hongyan");
			},
			group: ["diy_qgjs_hongyan_reset"],
			subSkill: {
				reset: {
					trigger: {
						global: "phaseAfter",
					},
					forced: true,
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_qgjs_hongyan_x = 3;
						player.storage.diy_qgjs_tianxiang_disabled = false;
						player.storage.diy_qgjs_tianxiang_club_disabled = false;
						player.markSkill("diy_qgjs_hongyan");
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_qgjs_tianxiang: {
			audio: "tianxiang",
			enable: "phaseUse",
			position: "he",
			selectCard: 1,
			filter(event, player) {
				if (player.storage.diy_qgjs_tianxiang_disabled) {
					return false;
				}
				const x = player.storage.diy_qgjs_hongyan_x ?? 3;
				return x > 0 && player.hasCard(c => get.color(c, player) === "red", "he");
			},
			filterCard(card, player) {
				return get.color(card, player) === "red";
			},
			check(card) {
				const player = get.player();
				const x = player.storage.diy_qgjs_hongyan_x ?? 3;
				if (card.name === "tao" && player.isDamaged()) {
					return 0;
				}
				if (card.name === "wuxie") {
					return 0;
				}
				// X >= 2 时滤牌收益极高；红牌充足时积极发动
				const redCount = player.countCards("h", c => get.color(c, player) === "red");
				const bonus = x >= 2 ? 8.2 : redCount >= 3 ? 7.0 : 5.5;
				return bonus - get.value(card, player);
			},
			async content(event, trigger, player) {
				await executeTianxiangJudge(player);
			},
			group: ["diy_qgjs_tianxiang_damage"],
			subSkill: {
				damage: {
					audio: "tianxiang",
					trigger: {
						player: "damageEnd",
					},
					filter(event, player) {
						if (player.storage.diy_qgjs_tianxiang_disabled) {
							return false;
						}
						const x = player.storage.diy_qgjs_hongyan_x ?? 3;
						return x > 0 && player.hasCard(c => get.color(c, player) === "red", "he");
					},
					async cost(event, trigger, player) {
						const res =
							(await player
								.chooseToDiscard({
									prompt: "天香：你可以弃置一张红色牌并进行一次判定",
									position: "he",
									selectCard: 1,
									filterCard(card) {
										return get.color(card, player) === "red";
									},
									ai(card) {
										if (card.name === "tao" && player.hp <= 2) {
											return 0;
										}
										return 7.8 - get.value(card, player);
									},
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool && res.cards?.length),
							cards: res.cards?.slice() ?? [],
						};
					},
					async content(event, trigger, player) {
						await executeTianxiangJudge(player);
					},
				},
			},
			ai: {
				order: 7.5,
				result: {
					player(player) {
						const x = player.storage.diy_qgjs_hongyan_x ?? 3;
						return x >= 2 ? 2.2 : 1.0;
					},
				},
				threaten: 1.9,
			},
		},

		// ================= 蔡文姬 =================
		diy_qgjs_hujia: {
			audio: "beige",
			mark: true,
			marktext: "笳",
			intro: {
				name: "胡笳",
				content(storage, player) {
					const cnt = player.storage.diy_qgjs_hujia_count ?? 0;
					return `累计因【胡笳】摸牌进度：${cnt} / 18`;
				},
				markcount(storage, player) {
					return player.storage.diy_qgjs_hujia_count ?? 0;
				},
			},
			trigger: {
				target: "useCardToTargeted",
			},
			filter(event, player) {
				return Boolean(event.card);
			},
			async cost(event, trigger, player) {
				const { bool } =
					(await player
						.chooseBool(`胡笳：是否令${get.translation(trigger.card)}对你不可响应并摸两张牌？`)
						.set("ai", () => {
							// 自己对自己用牌、或增益牌、或血线安全时积极发动蓄爆
							const eff = get.effect(player, trigger.card, trigger.player, player);
							if (eff >= 0) {
								return true;
							}
							if (player.hp >= 2 || player.countCards("h", { name: ["tao", "jiu"] }) > 0) {
								return true;
							}
							// 1 血且无桃酒时，若是致命杀/决斗且手里有闪/杀可防则不强吃
							if (trigger.card.name === "sha" && player.countCards("h", { name: "shan" }) > 0) {
								return false;
							}
							return false;
						})
						.forResult()) ?? {};
				event.result = { bool: Boolean(bool) };
			},
			async content(event, trigger, player) {
				const parent = trigger.getParent();
				if (parent?.directHit) {
					parent.directHit.add(player);
				}
				await player.draw(2);
				player.storage.diy_qgjs_hujia_count = (player.storage.diy_qgjs_hujia_count ?? 0) + 2;
				player.markSkill("diy_qgjs_hujia");
			},
			ai: {
				threaten: 2.1,
			},
		},
		diy_qgjs_beishuang: {
			audio: "duanchang",
			locked: true,
			marktext: "霜",
			intro: {
				name: "霜",
				content: "expansion",
				markcount: "expansion",
			},
			mod: {
				globalTo(from, to, distance) {
					if (!to.storage.diy_qgjs_shufen_awakened) {
						return distance + 1;
					}
				},
				cardUsable(card) {
					if (card?.hasGaintag?.("diy_qgjs_shufen_card")) {
						return Infinity;
					}
				},
			},
			group: ["diy_qgjs_beishuang_block", "diy_qgjs_beishuang_collect"],
			subSkill: {
				block: {
					audio: "duanchang",
					trigger: {
						target: "useCardToBefore",
					},
					forced: true,
					filter(event, player) {
						if (player.storage.diy_qgjs_shufen_awakened) {
							return false;
						}
						const type = get.type(event.card);
						return type === "equip" || type === "delay";
					},
					async content(event, trigger, player) {
						const parent: any = trigger.getParent();
						if (parent) {
							if (!Array.isArray(parent._diyBeishuangTargets)) {
								parent._diyBeishuangTargets = [];
							}
							parent._diyBeishuangTargets.add(player);
						}
						trigger.cancel();
					},
				},
				collect: {
					audio: "duanchang",
					trigger: {
						global: "useCardAfter",
					},
					forced: true,
					filter(event, player) {
						const awakened = Boolean(player.storage.diy_qgjs_shufen_awakened);
						if (awakened && get.type(event.card) === "equip") {
							return false;
						}
						const wasTarget =
							(Array.isArray(event.targets) && event.targets.includes(player)) ||
							(Array.isArray((event as any)._diyBeishuangTargets) && (event as any)._diyBeishuangTargets.includes(player));
						if (!wasTarget) {
							return false;
						}
						const cards: Card[] = (event.cards ?? []).filter((c: Card) => c && ["o", "d"].includes(get.position(c, true)));
						return cards.length > 0;
					},
					async content(event, trigger, player) {
						const cards: Card[] = (trigger.cards ?? []).filter((c: Card) => c && ["o", "d"].includes(get.position(c, true)));
						if (!cards.length || !player.isIn()) {
							return;
						}
						const next = player.addToExpansion(cards, "gain2");
						next.gaintag.add("diy_qgjs_beishuang");
						await next;
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		diy_qgjs_shufen: {
			audio: "duanchang",
			juexingji: true,
			skillAnimation: true,
			animationColor: "water",
			derivation: ["diy_qgjs_quzhong"],
			trigger: {
				player: "diy_qgjs_hujiaAfter",
			},
			forced: true,
			filter(event, player) {
				return !player.storage.diy_qgjs_shufen_awakened && (player.storage.diy_qgjs_hujia_count ?? 0) >= 18;
			},
			async content(event, trigger, player) {
				player.awakenSkill("diy_qgjs_shufen");
				player.storage.diy_qgjs_shufen_awakened = true;
				await player.removeSkills("diy_qgjs_hujia");
				await player.addSkills("diy_qgjs_quzhong");
				const frost = player.getExpansions("diy_qgjs_beishuang");
				if (frost.length && player.isIn()) {
					await player.gain(frost, "gain2");
					const inHand = frost.filter(c => player.getCards("h").includes(c));
					if (inHand.length) {
						player.addGaintag(inHand, "diy_qgjs_shufen_card");
					}
				}
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_qgjs_quzhong: {
			audio: "duanchang",
			locked: true,
			trigger: {
				player: "phaseEnd",
			},
			forced: true,
			async content(event, trigger, player) {
				let turnTarget: Player | undefined;
				const candidates = game.filterPlayer(p => p !== player && p.isIn());
				if (candidates.length === 1) {
					turnTarget = candidates[0];
				} else if (candidates.length > 1) {
					const tRes =
						(await player
							.chooseTarget({
								prompt: "曲终：选择一名角色令其翻面（随后你死亡）",
								forced: true,
								filterTarget(card, p, target) {
									return target !== p && target.isIn();
								},
								ai(target) {
									const att = get.attitude(player, target);
									if (att < 0) {
										return target.isTurnedOver() ? -5 : 10 + get.threaten(target) * 3;
									}
									return target.isTurnedOver() ? 8 : -10;
								},
							})
							.forResult()) ?? {};
					if (tRes.bool && tRes.targets?.length) {
						turnTarget = tRes.targets[0];
					} else {
						turnTarget = candidates[0];
					}
				}
				await player.die();
				if (turnTarget && turnTarget.isIn()) {
					await turnTarget.turnOver();
				}
			},
			ai: {
				threaten: 1.2,
			},
		},

		// ================= 甄姬（迁移自《曹魏望族》） =================
		diy_luoshen: {
			audio: "luoshen",
			mod: {
				ignoredHandcard(card) {
					if (card.hasGaintag("diy_luoshen")) {
						return true;
					}
				},
			},
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			check() {
				return true;
			},
			prompt2: "洛神：你可以进行判定，若为黑色重复判定；若为红色，获得本次所有判定牌且这些牌永久不计入手牌上限",
			async content(event, trigger, player) {
				const judgedCards: Card[] = [];
				while (player.isIn() && judgedCards.length < 30 && ui.cardPile.childNodes.length > 0) {
					const jRes =
						(await player
							.judge(card => (get.color(card) === "black" ? 2 : -1))
							.set("judge2", res => res.bool)
							.forResult()) ?? {};
					const jCard: Card | undefined = jRes.card;
					if (!jCard) {
						break;
					}
					if (["o", "d"].includes(get.position(jCard, true))) {
						await game.cardsGotoOrdering([jCard]);
					}
					judgedCards.add(jCard);
					if (jRes.color !== "black") {
						break;
					}
				}
				const validCards = judgedCards.filter(c => c && ["o", "d"].includes(get.position(c, true)));
				if (validCards.length && player.isIn()) {
					await player.gain(validCards, "gain2");
					const inHand = validCards.filter(c => player.getCards("h").includes(c));
					if (inHand.length) {
						player.addGaintag(inHand, "diy_luoshen");
					}
				}
			},
			ai: {
				threaten: 2.0,
			},
		},
		diy_qingcheng: {
			audio: "qingguo",
			group: ["diy_qingcheng_shan", "diy_qingcheng_guanxing"],
			subSkill: {
				shan: {
					audio: "qingguo",
					enable: ["chooseToRespond", "chooseToUse"],
					position: "he",
					filterCard(card) {
						return get.color(card) === "black";
					},
					viewAs: {
						name: "shan",
					},
					viewAsFilter(player) {
						return player.countCards("he", { color: "black" }) > 0;
					},
					hiddenCard(player, name) {
						return name === "shan" && player.countCards("he", { color: "black" }) > 0;
					},
					prompt: "倾城：将一张黑色牌当【闪】使用或打出",
					check(card) {
						const player = get.player();
						if (get.position(card) === "e") {
							return 5 - get.value(card, player);
						}
						return 7 - get.value(card, player);
					},
					ai: {
						respondShan: true,
						skillTagFilter(player, tag) {
							return tag === "respondShan" && player.countCards("he", { color: "black" }) > 0;
						},
					},
				},
				guanxing: {
					audio: "luoshen",
					trigger: {
						player: "phaseBegin",
					},
					filter(event, player) {
						return player.countCards("he", { color: "black" }) > 0;
					},
					async cost(event, trigger, player) {
						const totalBlack = player.countCards("he", { color: "black" });
						const res =
							(await player
								.chooseCard({
									position: "he",
									selectCard: [1, Infinity],
									filterCard(card) {
										return get.color(card) === "black";
									},
									prompt: "倾城：你可以弃置任意张黑色牌（X张），观看牌堆顶2X张牌并控顶/控底",
									ai(card) {
										const selected = ui.selected.cards.length;
										if (selected >= 2 || (selected >= 1 && totalBlack <= 2)) {
											return 0;
										}
										if (card.name === "wuxie") {
											return 0;
										}
										if (get.position(card) === "e" && get.value(card, player) >= 6) {
											return 0;
										}
										return 7 - get.value(card, player);
									},
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool && res.cards?.length),
							cards: res.cards?.slice() ?? [],
						};
					},
					async content(event, trigger, player) {
						const cards: Card[] = event.cards ?? [];
						if (!cards.length) {
							return;
						}
						await player.discard(cards);
						if (!player.isIn()) {
							return;
						}
						const lookNum = Math.min(2 * cards.length, ui.cardPile.childNodes.length);
						if (lookNum <= 0) {
							return;
						}
						if (player.isUnderControl(true)) {
							await player.chooseToGuanxing(lookNum);
						} else {
							const peeked = get.cards(lookNum);
							const blacks = peeked.filter(c => get.color(c) === "black");
							const reds = peeked
								.filter(c => get.color(c) !== "black")
								.sort((a, b) => get.value(b, player) - get.value(a, player));
							const toTop: Card[] = [...blacks];
							const toBottom: Card[] = [];
							if (reds.length > 0) {
								toTop.push(reds[0]);
								toBottom.push(...reds.slice(1));
							}
							for (let i = toTop.length - 1; i >= 0; i--) {
								ui.cardPile.insertBefore(toTop[i], ui.cardPile.firstChild);
							}
							for (const c of toBottom) {
								ui.cardPile.appendChild(c);
							}
							game.log(player, `观看了牌堆顶${lookNum}张牌，将${toTop.length}张置于牌堆顶，${toBottom.length}张置于牌堆底`);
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
		diy_qgjs_daqiao: "大乔",
		diy_qgjs_xiaoqiao: "小乔",
		diy_qgjs_caiwenji: "蔡文姬",
		diy_cwwz_zhenji: "甄姬",
		diy_qgjs_guose_card: "国色",
		diy_qgjs_guose_card_bg: "色",
		diy_qgjs_guose_card_info: "由大乔【国色】置入判定区的花色占位牌，判定阶段不触发判定结算，仅作为花色标记留存。",
		_diy_qgjs_guose_skip: "国色",
		diy_qgjs_guose: "国色",
		diy_qgjs_guose_clear: "国色",
		diy_qgjs_guose_take: "国色",
		diy_qgjs_guose_info:
			"出牌阶段每种花色限一次，你可以将一张牌置于一名角色的判定区（仅作花色占位，判定阶段不触发判定结算），然后你摸一张牌。判定区有牌的角色回合开始时，其可以选择获得其判定区内的所有牌。",
		diy_qgjs_wanzhuan: "婉转",
		diy_qgjs_wanzhuan_info:
			"当你使用基本牌或普通锦囊牌指定角色目标时，若此牌花色与该目标判定区内至少一张牌花色相同，你可以执行对应效果：♥，令其摸一张牌；♦，此牌对其额外结算一次；♣，令其横置；♠，令其判定，若为黑色则对其造成1点雷电伤害。",
		diy_qgjs_hongyan: "红颜",
		diy_qgjs_hongyan_reset: "红颜",
		diy_qgjs_hongyan_info:
			"锁定技，你的♠手牌和判定牌均视为♥；你判定前，若X大于0，你观看牌堆顶X张牌，获得其中一张并将其余牌置于牌堆底，然后本回合X减1（每回合初始X为3，X为0时本回合【天香】失效）。",
		diy_qgjs_tianxiang: "天香",
		diy_qgjs_tianxiang_damage: "天香",
		diy_qgjs_tianxiang_info:
			"出牌阶段或当你受到伤害后，若本回合此技能未失效且【红颜】观看数大于0，你可以弃置一张红色牌进行判定：♥，重置本回合【红颜】观看牌数为3；♣，你获得本回合进入弃牌堆的至多两张牌且本回合【天香】失效；♦，无额外效果。",
		diy_qgjs_hujia: "胡笳",
		diy_qgjs_hujia_info: "当你成为牌的目标后，你可以令此牌对你不可响应，然后摸两张牌。",
		diy_qgjs_beishuang: "悲霜",
		diy_qgjs_beishuang_block: "悲霜",
		diy_qgjs_beishuang_collect: "悲霜",
		diy_qgjs_beishuang_info:
			"锁定技，每当有牌指定你为目标后，你于此牌结算完成时将之置于你的武将牌前（称为“霜”；未觉醒时指定你的装备牌与延时锦囊亦直接收入武将牌前）；未觉醒时其他角色计算与你的距离+1。",
		diy_qgjs_shufen: "书愤",
		diy_qgjs_shufen_info:
			"觉醒技，当你因【胡笳】累计摸牌达到18张时，你失去【胡笳】，修改【悲霜】（改为仅收入非装备牌且移除+1距离），获得【曲终】，并获得武将牌前所有“霜”牌（这些牌使用时无次数限制）。",
		diy_qgjs_quzhong: "曲终",
		diy_qgjs_quzhong_info: "锁定技，你的回合结束时，你死亡并令一名角色翻面。",
		diy_luoshen: "洛神",
		diy_luoshen_info:
			"准备阶段，你可以进行判定：若结果为黑色，你重复此流程；若结果为红色，你获得本次所有判定牌（含黑色与红色判定牌），且这些牌不计入你的手牌上限。",
		diy_qingcheng: "倾城",
		diy_qingcheng_shan: "倾城",
		diy_qingcheng_guanxing: "倾城",
		diy_qingcheng_info:
			"你可以将一张黑色牌当【闪】使用或打出；回合开始时，你可以弃置任意张黑色牌（设为X张），观看牌堆顶2X张牌，然后将其中任意张牌置于牌堆顶或牌堆底。",
	},
};

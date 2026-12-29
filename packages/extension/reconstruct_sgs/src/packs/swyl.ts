import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

function findNextLightningHost(startPlayer: Player | null | undefined, owner?: Player, tried?: Set<Player>): Player | undefined {
	let cur = startPlayer;
	let guard = 0;
	const maxSteps = (game.players?.length ?? 8) + 4;
	while (cur && (cur.isOut() || cur.isDead() || cur.isDisabledJudge() || cur === owner || tried?.has(cur)) && guard < maxSteps) {
		cur = cur.getNext();
		guard++;
	}
	if (cur && cur.isIn() && !cur.isDisabledJudge() && cur !== owner && !tried?.has(cur)) {
		return cur;
	}
	return game.findPlayer(p => p !== owner && p.isIn() && !p.isDisabledJudge() && !tried?.has(p));
}

async function attachExclusiveShandian(startPlayer: Player | null | undefined, owner: Player, cardObj: Card): Promise<Player | null> {
	const tried = new Set<Player>();
	let cursor = startPlayer;
	const maxTries = Math.max(1, game.players?.length ?? 4);
	for (let i = 0; i < maxTries; i++) {
		const host = findNextLightningHost(cursor, owner, tried);
		if (!host) {
			break;
		}
		tried.add(host);
		await host.addJudge(cardObj, [cardObj]);
		if (host.hasJudge("diy_shenzhangjiao_shandian")) {
			return host;
		}
		cursor = host.getNext();
	}
	return null;
}

const POMO_EXCLUDED = new Set(["nanman", "wanjian", "wuxie", "diy_pomo"]);

function getPomoTrickList(player: Player): string[] {
	const used: string[] = player.storage._diy_pomo_used ?? [];
	const res: string[] = [];
	for (const name of lib.inpile) {
		if (POMO_EXCLUDED.has(name) || used.includes(name)) {
			continue;
		}
		if (get.type(name) !== "trick") {
			continue;
		}
		const info = lib.card[name];
		if (!info || info.enable === false || info.notarget) {
			continue;
		}
		const vcard = { name, isCard: true };
		if (player.hasUseTarget(vcard) && lib.filter.cardUsable(vcard, player)) {
			res.push(name);
		}
	}
	return res;
}

interface KongbaiOption {
	name: string;
	nature?: string;
	key: string;
	typeLabel: string;
}

function getKongbaiCardList(player: Player): KongbaiOption[] {
	const used: string[] = player.storage.diy_shenbi_equip_used ?? [];
	const res: KongbaiOption[] = [];
	const basics: Array<{ name: string; nature?: string; key: string }> = [
		{ name: "sha", key: "sha" },
		{ name: "sha", nature: "fire", key: "sha_fire" },
		{ name: "sha", nature: "thunder", key: "sha_thunder" },
		{ name: "tao", key: "tao" },
		{ name: "jiu", key: "jiu" },
	];
	for (const b of basics) {
		if (used.includes(b.key)) {
			continue;
		}
		const vcard = b.nature ? { name: b.name, nature: b.nature, isCard: true } : { name: b.name, isCard: true };
		if (player.hasUseTarget(vcard) && lib.filter.cardUsable(vcard, player)) {
			res.push({ ...b, typeLabel: "基本" });
		}
	}
	for (const name of lib.inpile) {
		if (POMO_EXCLUDED.has(name) || used.includes(name)) {
			continue;
		}
		if (get.type(name) !== "trick") {
			continue;
		}
		const info = lib.card[name];
		if (!info || info.enable === false || info.notarget) {
			continue;
		}
		const vcard = { name, isCard: true };
		if (player.hasUseTarget(vcard) && lib.filter.cardUsable(vcard, player)) {
			res.push({ name, key: name, typeLabel: "锦囊" });
		}
	}
	return res;
}

export const swylPack: PackBundle = {
	sortKey: "reconstruct_sgs_swyl",
	sortName: "神武英烈",
	character: {
		diy_swyl_shen_zhangjiao: {
			sex: "male",
			group: "shen",
			hp: 2,
			skills: ["diy_swyl_wangyu", "diy_swyl_tianfa"],
			img: "extension/reconstruct_sgs/image/character/diy_swyl_shen_zhangjiao.webp",
		},
		diy_swyl_shen_xuyou: {
			sex: "male",
			group: "shen",
			hp: 3,
			skills: ["diy_swyl_hunxiao", "diy_swyl_tuichen"],
			img: "extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp",
		},
		diy_swyl_shenmaliang: {
			sex: "male",
			group: "shen",
			hp: 3,
			skills: ["diy_zishu", "diy_shenbi", "diy_hunyuan"],
			img: "extension/reconstruct_sgs/image/character/diy_swyl_shenmaliang.webp",
		},
		diy_swyl_modiaochan: {
			sex: "female",
			group: "mo",
			hp: 3,
			skills: ["diy_swyl_lijian", "diy_swyl_huoxin"],
			img: "extension/reconstruct_sgs/image/character/diy_swyl_modiaochan.webp",
		},
	},
	characterTitle: {
		diy_swyl_shen_zhangjiao: "黄天劫雷",
		diy_swyl_shen_xuyou: "昏晓狂士",
		diy_swyl_shenmaliang: "妙笔乾坤",
		diy_swyl_modiaochan: "倾世魔姝",
	},
	card: {
		diy_pomo: {
			type: "trick",
			enable: false,
			image: "ext:reconstruct_sgs/image/card/diy_pomo.webp",
			ai: {
				basic: {
					useful: 6.5,
					value: 7.5,
				},
			},
		},
		diy_shenbi_card: {
			type: "equip",
			subtype: "equip5",
			enable: true,
			selectTarget: -1,
			filterTarget(card, player, target) {
				return player === target;
			},
			modTarget: true,
			allowMultiple: false,
			async content(event, trigger, player) {
				if (event.cards?.length) {
					await event.target.equip(event.cards[0]);
				}
			},
			skills: ["diy_shenbi_equip"],
			destroy: true,
			image: "ext:reconstruct_sgs/image/card/diy_shenbi_card.webp",
			ai: {
				basic: {
					equipValue: 8.5,
					value: 8.5,
				},
			},
		},
		diy_kongbai: {
			type: "basic",
			enable: false,
			destroy: true,
			image: "ext:reconstruct_sgs/image/card/diy_kongbai.webp",
			ai: {
				basic: {
					useful: 5.5,
					value: 6.5,
				},
			},
		},
		diy_shenzhangjiao_shandian: {
			audio: "shandian",
			image: "ext:reconstruct_sgs/image/card/diy_shenzhangjiao_shandian.webp",
			fullimage: true,
			type: "delay",
			cardnature: "thunder",
			allowDuplicate: true,
			modTarget(card, player, target) {
				return !target.isOut() && !target.isDisabledJudge();
			},
			enable(card, player) {
				return !player.isOut() && !player.isDisabledJudge();
			},
			filterTarget(card, player, target) {
				return !target.isOut() && !target.isDisabledJudge() && player === target;
			},
			selectTarget: [-1, -1],
			toself: true,
			judge(card) {
				return card.name === "shan" ? -5 : 1;
			},
			judge2() {
				// 必须恒返回 true，确保非【闪】时也会进入 effect 持续翻牌直至翻出【闪】
				return true;
			},
			async effect(event, trigger, player, result) {
				// 提前记录下家，防止宿主被雷电劈死后 player.getNext() 失效导致闪电丢失
				const savedNext = player.getNext();
				const flipped: Card[] = [];
				if (result?.card) {
					flipped.add(result.card);
				}
				let hitShan = result?.card?.name === "shan";
				while (!hitShan && ui.cardPile.childNodes.length > 0 && player.isIn()) {
					const nextRes = await player
						.judge({
							judge(card) {
								return card.name === "shan" ? -5 : 1;
							},
							judge2(res) {
								return res.bool === false;
							},
						})
						.forResult();
					if (nextRes?.card) {
						flipped.add(nextRes.card);
						if (nextRes.card.name === "shan") {
							hitShan = true;
						}
					} else {
						break;
					}
				}
				const cardObj = event.cards?.[0] || event.card;
				const owner: Player | undefined =
					cardObj?.storage?.diy_swyl_owner || game.findPlayer(p => p.hasSkill("diy_swyl_wangyu"), true);
				if (hitShan && player.isIn() && owner && owner.isAlive()) {
					const gainable = flipped.filter(c => ["o", "d"].includes(get.position(c, true)));
					const maxGain = Math.min(5, gainable.length);
					const optGain = `令其获得其中至多${maxGain}张判定牌`;
					const dmg = Math.max(1, player.countCards("h", "shan"));
					const optDmg = `令其受到${dmg}点雷电伤害`;
					const res =
						(await owner
							.chooseControl([optGain, optDmg])
							.set("includeOut", true)
							.set("prompt", `天罚：对${get.translation(player)}选择一项生效`)
							.set("ai", () => (get.attitude(owner, player) > 0 ? optGain : optDmg))
							.forResult()) ?? {};
					const control = res.control ?? (get.attitude(owner, player) > 0 ? optGain : optDmg);
					if (control === optGain) {
						let toGain = gainable;
						if (gainable.length > 5) {
							const pickRes =
								(await player
									.chooseCardButton(gainable, 5, true, "天罚：选择获得其中5张判定牌")
									.set("ai", (button: any) => get.value(button.link, player))
									.forResult()) ?? {};
							toGain = Array.isArray(pickRes.links) && pickRes.links.length ? pickRes.links : gainable.slice(0, 5);
						}
						if (toGain.length) {
							await player.gain({
								cards: toGain,
								animate: "gain2",
							});
						}
					} else {
						await player.damage({
							source: owner,
							num: dmg,
							nature: "thunder",
						});
					}
				}
				// 无论生效、未生效或劈死宿主，只要神张角存活，闪电永不消失，顺延传给下一名合法存活角色
				if (owner && owner.isDead()) {
					return;
				}
				const targetCard = event.cards?.[0] || cardObj;
				if (owner && targetCard) {
					await attachExclusiveShandian(savedNext, owner, targetCard);
				}
			},
			async cancel(event, trigger, player) {
				const cardObj = event.cards?.[0] || event.card;
				const owner: Player | undefined =
					cardObj?.storage?.diy_swyl_owner || game.findPlayer(p => p.hasSkill("diy_swyl_wangyu"), true);
				if (owner && owner.isDead()) {
					return;
				}
				const targetCard = event.cards?.[0] || cardObj;
				if (owner && targetCard) {
					await attachExclusiveShandian(player.getNext(), owner, targetCard);
				}
			},
			ai: {
				basic: {
					order: 1,
					useful: 0,
					value: 0,
				},
				result: {
					target: -1,
				},
			},
		},
	},
	skill: {
		diy_swyl_wangyu: {
			audio: "leiji",
			forced: true,
			global: "diy_swyl_wangyu_lock",
			mod: {
				targetEnabled() {
					return false;
				},
			},
			group: ["diy_swyl_wangyu_start", "diy_swyl_wangyu_skip", "diy_swyl_wangyu_die"],
			subSkill: {
				lock: {
					charlotte: true,
					mod: {
						canBeDiscarded(card) {
							if (card.name === "diy_shenzhangjiao_shandian") {
								return false;
							}
						},
						canBeGained(card) {
							if (card.name === "diy_shenzhangjiao_shandian") {
								return false;
							}
						},
						cardDiscardable(card) {
							if (card.name === "diy_shenzhangjiao_shandian") {
								return false;
							}
						},
						cardRecastable(card) {
							if (card.name === "diy_shenzhangjiao_shandian") {
								return false;
							}
						},
					},
					trigger: {
						player: ["dieBefore", "phaseBegin", "phaseJudgeAfter"],
						global: "gameDrawAfter",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						if (event.name === "die") {
							return player.hasJudge("diy_shenzhangjiao_shandian");
						}
						// 兜底守护：若场上有存活且已离场的神张角，但专属【閃電】意外不在任何存活角色判定区，立刻自动补回，绝不出现开局漏挂或 2v1
						const owner = game.findPlayer(p => p.hasSkill("diy_swyl_wangyu") && p.isAlive() && p.isOut(), true);
						if (!owner) {
							return false;
						}
						return !game.hasPlayer(p => p.isIn() && p.hasJudge("diy_shenzhangjiao_shandian"));
					},
					async content(event, trigger, player) {
						if (trigger.name === "die") {
							const shandian = player.getCards("j").find(c => c.name === "diy_shenzhangjiao_shandian");
							const owner: Player | undefined =
								shandian?.storage?.diy_swyl_owner || game.findPlayer(p => p.hasSkill("diy_swyl_wangyu"), true);
							if (owner && owner.isAlive() && owner !== player) {
								game.log("专属【閃電】宿主阵亡，", owner, "同步死亡");
								if (owner.isOut()) {
									owner.in("diy_swyl_wangyu");
								}
								await owner.die({ source: trigger.source });
							}
							return;
						}
						const owner = game.findPlayer(p => p.hasSkill("diy_swyl_wangyu") && p.isAlive() && p.isOut(), true);
						if (!owner || game.hasPlayer(p => p.isIn() && p.hasJudge("diy_shenzhangjiao_shandian"))) {
							return;
						}
						let cardObj: Card | undefined = owner.storage.diy_swyl_shandian_card;
						if (!cardObj || !["o", "d", "c"].includes(get.position(cardObj, true))) {
							cardObj = game.createCard2("diy_shenzhangjiao_shandian", "spade", 9);
							cardObj.storage = { diy_swyl_owner: owner };
							owner.storage.diy_swyl_shandian_card = cardObj;
						}
						const startHost = trigger.name === "gameDraw" ? (_status as any).firstAct || game.zhu || game.players[0] : player;
						await attachExclusiveShandian(startHost, owner, cardObj);
					},
				},
				start: {
					audio: "leiji",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					filter(event, player) {
						return !player.storage.diy_swyl_started && (event.name !== "phase" || game.phaseNumber === 0);
					},
					async content(event, trigger, player) {
						player.storage.diy_swyl_started = true;
						// 1. 移除牌堆中所有普通【闪电】
						const normalShandians = (Array.from(ui.cardPile.childNodes) as Card[]).filter(c => c.name === "shandian");
						for (const c of normalShandians) {
							c.remove();
						}
						if (normalShandians.length) {
							game.updateRoundNumber();
							game.log(player, `移除了牌堆中的${normalShandians.length}张【闪电】`);
						}
						// 2. 神张角可将任意张初始手牌交给任意名角色
						while (player.hasCards("h") && game.hasPlayer(p => p !== player && p.isIn())) {
							const { bool, cards, targets } = (await player
								.chooseCardTarget({
									prompt: "亡语：你可以将任意张初始手牌交给一名其他角色（点击取消结束分配）",
									position: "h",
									selectCard: [1, Infinity],
									filterTarget: lib.filter.notMe,
									ai1(card) {
										return 10 - get.value(card);
									},
									ai2(target) {
										return get.attitude(player, target);
									},
								})
								.forResult()) ?? {};
							if (!bool || !cards?.length || !targets?.length) {
								break;
							}
							await player.give(cards, targets[0]);
						}
						// 3. 神张角离场（保留玩家实体接收选择和胜负判定，但不计座次距离、跳过回合）
						player.out("diy_swyl_wangyu");
						// 4. 生成专属【閃電】（♠9）置入真实 1 号位（若 1 号位为神张角本人或免疫延时锦囊如谋陆抗，自动顺延至下一合法角色）
						const starter = (_status as any).firstAct || game.zhu || game.players[0];
						const exclusive = game.createCard2("diy_shenzhangjiao_shandian", "spade", 9);
						exclusive.storage = { diy_swyl_owner: player };
						player.storage.diy_swyl_shandian_card = exclusive;
						await attachExclusiveShandian(starter, player, exclusive);
					},
				},
				skip: {
					trigger: {
						player: "phaseBefore",
					},
					forced: true,
					popup: false,
					async content(event, trigger) {
						trigger.cancel();
					},
				},
				die: {
					audio: "leiji",
					trigger: {
						global: "die",
					},
					forced: true,
					filter(event, player) {
						if (event.player === player || player.isDead()) {
							return false;
						}
						const exclusive: Card | undefined = player.storage.diy_swyl_shandian_card;
						if (exclusive && event.player.getCards("j").includes(exclusive)) {
							return true;
						}
						return event.player.hasJudge("diy_shenzhangjiao_shandian");
					},
					async content(event, trigger, player) {
						game.log("专属【闪电】宿主阵亡，", player, "同步死亡");
						await player.die({ source: trigger.source });
					},
				},
			},
			ai: {
				threaten: 1.5,
			},
		},
		diy_swyl_tianfa: {
			audio: "leiji",
			forced: true,
			ai: {
				threaten: 1.8,
			},
		},

		// ================= 神许攸 =================
		diy_swyl_hunxiao: {
			audio: "chenglue",
			mark: true,
			zhuanhuanji: true,
			marktext: "☯",
			derivation: ["diy_swyl_poxiao", "diy_swyl_huanghun"],
			intro: {
				content(storage, player) {
					const cnt = player.storage.diy_swyl_hunxiao_cnt ?? 0;
					const stateText = storage ? "阴（将失去【破晓】并获得【黄昏】）" : "阳（将失去【黄昏】并获得【破晓】）";
					return `${stateText}<br>当前用牌/打出计数：${cnt}/3`;
				},
			},
			group: ["diy_swyl_hunxiao_count", "diy_swyl_hunxiao_alt", "diy_swyl_hunxiao_end", "diy_swyl_hunxiao_clear"],
			subSkill: {
				count: {
					audio: "chenglue",
					trigger: {
						player: ["useCardAfter", "respondAfter"],
					},
					filter(event, player) {
						const next = (player.storage.diy_swyl_hunxiao_cnt ?? 0) + 1;
						if (next >= 3) {
							player.storage.diy_swyl_hunxiao_cnt = 0;
							player.markSkill("diy_swyl_hunxiao");
							return true;
						}
						player.storage.diy_swyl_hunxiao_cnt = next;
						player.markSkill("diy_swyl_hunxiao");
						return false;
					},
					check() {
						return true;
					},
					prompt2(event, player) {
						return player.storage.diy_swyl_hunxiao
							? "摸两张牌，失去【破晓】并获得【黄昏】"
							: "摸两张牌，失去【黄昏】并获得【破晓】";
					},
					async content(event, trigger, player) {
						const isYin = Boolean(player.storage.diy_swyl_hunxiao);
						player.changeZhuanhuanji("diy_swyl_hunxiao");
						player.storage.diy_swyl_hunxiao_times = (player.storage.diy_swyl_hunxiao_times ?? 0) + 1;
						await player.draw(2);
						if (!isYin) {
							await player.changeSkills(["diy_swyl_poxiao"], ["diy_swyl_huanghun"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp"
							);
						} else {
							await player.changeSkills(["diy_swyl_huanghun"], ["diy_swyl_poxiao"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yin.webp"
							);
						}
					},
				},
				alt: {
					audio: "chenglue",
					trigger: {
						global: "phaseBefore",
						player: ["enterGame", "damageEnd"],
					},
					filter(event) {
						if (event.name === "phase") {
							return game.phaseNumber === 0;
						}
						return true;
					},
					check() {
						return true;
					},
					prompt2(event, player) {
						return player.storage.diy_swyl_hunxiao
							? "发动【昏晓】（不摸牌）：失去【破晓】并获得【黄昏】"
							: "发动【昏晓】（不摸牌）：失去【黄昏】并获得【破晓】";
					},
					async content(event, trigger, player) {
						const isYin = Boolean(player.storage.diy_swyl_hunxiao);
						player.changeZhuanhuanji("diy_swyl_hunxiao");
						player.storage.diy_swyl_hunxiao_times = (player.storage.diy_swyl_hunxiao_times ?? 0) + 1;
						if (!isYin) {
							await player.changeSkills(["diy_swyl_poxiao"], ["diy_swyl_huanghun"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yang.webp"
							);
						} else {
							await player.changeSkills(["diy_swyl_huanghun"], ["diy_swyl_poxiao"]);
							game.broadcastAll(
								(target, img) => {
									if (target.name === "diy_swyl_shen_xuyou" && target.node?.avatar) {
										target.smoothAvatar?.(false);
										target.node.avatar.setBackgroundImage(img);
									} else if (target.name2 === "diy_swyl_shen_xuyou" && target.node?.avatar2) {
										target.smoothAvatar?.(true);
										target.node.avatar2.setBackgroundImage(img);
									}
								},
								player,
								"extension/reconstruct_sgs/image/character/diy_swyl_shen_xuyou_yin.webp"
							);
						}
					},
				},
				end: {
					audio: "chenglue",
					trigger: {
						global: "phaseJieshuBegin",
					},
					forced: true,
					filter(event, player) {
						return (player.storage.diy_swyl_hunxiao_times ?? 0) > 0;
					},
					async content(event, trigger, player) {
						const x = player.storage.diy_swyl_hunxiao_times ?? 0;
						if (x > 0) {
							await player.draw(x);
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_swyl_hunxiao_times = 0;
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_swyl_tuichen: {
			audio: "shicai",
			enable: "phaseUse",
			position: "he",
			filterCard: true,
			selectCard: [1, Infinity],
			discard: false,
			lose: false,
			prompt: "将任意张牌置入弃牌堆，亮出牌堆顶等量张牌并使用其中任意张牌，其余置底",
			check(card) {
				return 5 - get.value(card);
			},
			async content(event, trigger, player) {
				const count = event.cards.length;
				await player.loseToDiscardpile({ cards: event.cards });
				const shown = get.cards(count);
				if (!shown.length) {
					return;
				}
				await game.cardsGotoOrdering(shown);
				await player.showCards(shown, `${get.translation(player)}发动【推陈】亮出的牌`);
				const remaining = shown.slice();
				while (remaining.length > 0 && player.isIn()) {
					const usable = remaining.filter(c => get.position(c, true) === "o" && player.hasUseTarget(c, true));
					if (!usable.length) {
						break;
					}
					const { bool, links } = (await player
						.chooseCardButton({
							prompt: "推陈：可以使用其中任意张牌（遵守距离与次数限制）",
							cards: usable,
							select: 1,
							ai(button) {
								return player.getUseValue(button.link);
							},
						})
						.forResult()) ?? {};
					if (!bool || !links?.length) {
						break;
					}
					const picked: Card = links[0];
					remaining.remove(picked);
					await player.chooseUseTarget({
						card: picked,
						cards: [picked],
						addCount: true,
					});
				}
				for (const c of remaining) {
					if (get.position(c, true) === "o") {
						ui.cardPile.appendChild(c);
					}
				}
				game.updateRoundNumber();
			},
			ai: {
				order: 5,
				result: {
					player(player) {
						if (player.getHistory("useSkill", evt => evt.skill === "diy_swyl_tuichen").length >= 2) {
							return 0;
						}
						return player.countCards("h") >= 3 ? 1 : 0;
					},
				},
				threaten: 1.7,
			},
		},
		diy_swyl_poxiao: {
			audio: "shicai",
			trigger: {
				player: ["gainAfter", "loseAfter"],
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			group: ["diy_swyl_poxiao_clear"],
			filter(event, player) {
				if (event.getParent("diy_swyl_poxiao")?.name === "diy_swyl_poxiao") {
					return false;
				}
				const evt = event.getl?.(player);
				const handChanged = event.name === "gain" ? event.player === player && event.cards?.length > 0 : Boolean(evt?.hs?.length > 0);
				if (!handChanged) {
					return false;
				}
				const hands = player.getCards("h");
				if (!hands.length) {
					return false;
				}
				const red = hands.filter(c => get.color(c) === "red").length;
				const black = hands.filter(c => get.color(c) === "black").length;
				if (red !== black) {
					return false;
				}
				const usedNames: string[] = player.storage.diy_swyl_poxiao_names ?? [];
				return hands.some(c => !usedNames.includes(c.name) && player.hasUseTarget({ name: c.name, nature: c.nature, isCard: true }, false));
			},
			check() {
				return true;
			},
			prompt2: "展示所有手牌，并视为使用其中一张本回合未通过【破晓】使用过的牌",
			async content(event, trigger, player) {
				await player.showHandcards(`${get.translation(player)}发动【破晓】展示了所有手牌`);
				const usedNames: string[] = player.storage.diy_swyl_poxiao_names ?? [];
				const candidates = player.getCards(
					"h",
					c => !usedNames.includes(c.name) && player.hasUseTarget({ name: c.name, nature: c.nature, isCard: true }, false)
				);
				if (!candidates.length) {
					return;
				}
				const { bool, links } = (await player
					.chooseCardButton({
						prompt: "破晓：选择一张展示牌视为使用之",
						cards: candidates,
						select: 1,
						ai(button) {
							return player.getUseValue({ name: button.link.name, nature: button.link.nature, isCard: true });
						},
					})
					.forResult()) ?? {};
				if (bool && links?.length) {
					const picked: Card = links[0];
					if (!Array.isArray(player.storage.diy_swyl_poxiao_names)) {
						player.storage.diy_swyl_poxiao_names = [];
					}
					player.storage.diy_swyl_poxiao_names.add(picked.name);
					await player.chooseUseTarget({
						card: { name: picked.name, nature: picked.nature, isCard: true },
						addCount: false,
					});
				}
			},
			subSkill: {
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_swyl_poxiao_names = [];
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_swyl_huanghun: {
			audio: "chenglue",
			mod: {
				cardUsable(card, player) {
					if (game.hasPlayer(p => p !== player && p.countCards("h") === player.countCards("h"))) {
						return Infinity;
					}
				},
			},
			trigger: {
				player: "useCard",
			},
			filter(event, player) {
				if (!player.hasCards("hs", c => get.type(c) === "basic")) {
					return false;
				}
				return (event.targets ?? []).some((t: Player) => t.countCards("h") !== player.countCards("h"));
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseCard({
						prompt: "黄昏：你可以打出一张基本牌，令手牌数与你不等的目标不可响应此牌",
						position: "hs",
						filterCard(card) {
							return get.type(card) === "basic" && lib.filter.cardRespondable(card, player);
						},
						ai(card) {
							return get.tag(trigger.card, "damage") > 0 ? 6 - get.value(card) : 0;
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				await player.respond({
					cards: event.cards,
					skill: event.name,
				});
				const diffTargets = (trigger.targets ?? []).filter((t: Player) => t.countCards("h") !== player.countCards("h"));
				if (diffTargets.length) {
					trigger.directHit.addArray(diffTargets);
					game.log(diffTargets, "无法响应", trigger.card);
				}
			},
			ai: {
				threaten: 1.7,
			},
		},
		// ================= 神马良 & 定制牌全局技能 =================
		_diy_pomo_use: {
			audio: "zishu",
			enable: "phaseUse",
			filter(event, player) {
				return player.hasCards("h", c => c.name === "diy_pomo") && getPomoTrickList(player).length > 0;
			},
			async content(event, trigger, player) {
				const pomoCard = player.getCards("h", c => c.name === "diy_pomo")[0];
				if (!pomoCard) {
					return;
				}
				const candidates = getPomoTrickList(player);
				if (!candidates.length) {
					return;
				}
				const vcards = candidates.map(name => ["锦囊", "", name]);
				const { bool, links } =
					(await player
						.chooseButton(["泼墨：选择要转化使用的普通锦囊牌（本回合每种牌名限一次）", [vcards, "vcard"]], true)
						.set("ai", (button: any) => {
							const name = button.link[2];
							const base = player.getUseValue({ name, isCard: true });
							if (base <= 0) {
								return 0;
							}
							const bonus = name === "wuzhong" ? 4.5 : name === "shunshou" || name === "guohe" ? 2.5 : name === "juedou" ? 2 : 0;
							return base + bonus;
						})
						.forResult()) ?? {};
				if (!bool || !links?.length) {
					return;
				}
				const chosenName: string = links[0][2];
				if (!Array.isArray(player.storage._diy_pomo_used)) {
					player.storage._diy_pomo_used = [];
				}
				player.storage._diy_pomo_used.add(chosenName);

				// 记录到全场拥有【自书】的神马良身上
				const maliangs = game.filterPlayer(p => p.hasSkill("diy_zishu"));
				for (const ml of maliangs) {
					if (!ml.storage.diy_zishu_records) {
						ml.storage.diy_zishu_records = {};
					}
					ml.storage.diy_zishu_records[chosenName] = (ml.storage.diy_zishu_records[chosenName] ?? 0) + 1;
					ml.markSkill("diy_zishu");
				}

				// 归属方案 A：其他角色使用【泼墨】时实体牌归还神马良，虚拟结算；神马良自己使用时正常入弃牌堆防无限循环
				if (!player.hasSkill("diy_zishu") && maliangs.length > 0) {
					await maliangs[0].gain(pomoCard, player, "giveAuto");
					await player.chooseUseTarget({ name: chosenName, isCard: true }, true);
				} else {
					await player.chooseUseTarget({ name: chosenName }, [pomoCard], true);
				}
			},
			ai: {
				order: 7.2,
				result: {
					player(player) {
						const candidates = getPomoTrickList(player);
						if (!candidates.length) {
							return 0;
						}
						let best = 0;
						for (const name of candidates) {
							const v = player.getUseValue({ name, isCard: true });
							if (v > best) {
								best = v;
							}
						}
						// 其他角色使用会把【泼墨】还给神马良，若神马良是敌人则略提高使用门槛
						const enemyML = !player.hasSkill("diy_zishu") && game.hasPlayer(p => p.hasSkill("diy_zishu") && get.attitude(player, p) < 0);
						const threshold = enemyML ? 3.5 : 0.5;
						return best > threshold ? 1 : 0;
					},
				},
			},
		},
		_diy_maliang_turn_clear: {
			trigger: {
				global: "phaseAfter",
			},
			silent: true,
			async content(event, trigger, player) {
				if (player.storage._diy_pomo_used?.length) {
					player.storage._diy_pomo_used = [];
				}
				if (player.storage.diy_shenbi_equip_used?.length) {
					player.storage.diy_shenbi_equip_used = [];
				}
			},
		},
		_diy_kongbai_destroy: {
			trigger: {
				global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
			},
			silent: true,
			filter() {
				return Array.from(ui.discardPile.childNodes).some((c: any) => c.name === "diy_kongbai" || c.name === "diy_shenbi_card");
			},
			async content() {
				const toRemove = (Array.from(ui.discardPile.childNodes) as Card[]).filter(
					c => c.name === "diy_kongbai" || c.name === "diy_shenbi_card"
				);
				for (const c of toRemove) {
					c.fix();
					c.remove();
				}
			},
		},
		diy_zishu: {
			audio: "zishu",
			locked: true,
			mark: true,
			marktext: "自书",
			init(player) {
				if (!player.storage.diy_zishu_records) {
					player.storage.diy_zishu_records = {};
				}
			},
			intro: {
				name: "自书记录",
				markcount(storage, player) {
					const rec: Record<string, number> = player?.storage?.diy_zishu_records ?? {};
					return Object.values(rec).reduce((s, n) => s + n, 0);
				},
				content(storage, player) {
					const rec: Record<string, number> = player?.storage?.diy_zishu_records ?? {};
					const entries = Object.entries(rec).filter(([, n]) => n > 0);
					if (!entries.length) {
						return "暂无【泼墨】转化牌名记录";
					}
					return entries.map(([name, n]) => `${get.translation(name)} ×${n}`).join("、");
				},
			},
			mod: {
				ignoredHandcard(card) {
					if (card.name === "diy_pomo") {
						return true;
					}
				},
			},
			group: ["diy_zishu_init"],
			subSkill: {
				init: {
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					filter(event, player) {
						return !player.storage.diy_zishu_inited && (event.name !== "phase" || game.phaseNumber === 0);
					},
					async content(event, trigger, player) {
						player.storage.diy_zishu_inited = true;
						if (!player.storage.diy_zishu_records) {
							player.storage.diy_zishu_records = {};
						}
						for (let i = 0; i < 6; i++) {
							const card = game.createCard2("diy_pomo", "none", 0);
							const idx = Math.floor(Math.random() * (ui.cardPile.childNodes.length + 1));
							ui.cardPile.insertBefore(card, ui.cardPile.childNodes[idx] ?? null);
						}
						game.log(player, "将6张", "#g【泼墨】", "随机洗入了牌堆");
						player.markSkill("diy_zishu");
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_shenbi: {
			audio: "yingyuan",
			locked: true,
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			forced: true,
			filter(event, player) {
				return !player.isDisabled(5) && !player.getCards("e").some(c => c.name === "diy_shenbi_card");
			},
			async content(event, trigger, player) {
				const card = game.createCard2("diy_shenbi_card", "club", 13);
				await player.equip(card);
			},
			group: ["diy_shenbi_destroy"],
			subSkill: {
				destroy: {
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					silent: true,
					filter(event, player) {
						const es = event.getl?.(player)?.es ?? [];
						return es.some((c: Card) => c.name === "diy_shenbi_card");
					},
					async content(event, trigger, player) {
						const es: Card[] = (trigger.getl?.(player)?.es ?? []).filter((c: Card) => c.name === "diy_shenbi_card");
						for (const c of es) {
							const owner = get.owner(c);
							if (owner) {
								await owner.lose([c], ui.special);
							}
							c.fix();
							c.remove();
						}
						if (es.length) {
							game.log("#g【神笔】", "离开装备区并已销毁");
						}
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_shenbi_equip: {
			equipSkill: true,
			group: ["diy_shenbi_equip_draw", "diy_shenbi_equip_write"],
			subSkill: {
				draw: {
					audio: "yingyuan",
					equipSkill: true,
					trigger: {
						player: "phaseDrawBefore",
					},
					async cost(event, trigger, player) {
						const { bool } =
							(await player
								.chooseBool("神笔：是否跳过摸牌阶段，改为获得3张【空白牌】？")
								.set("ai", () => true)
								.forResult()) ?? {};
						event.result = { bool: Boolean(bool) };
					},
					async content(event, trigger, player) {
						trigger.cancel();
						const cards = [
							game.createCard2("diy_kongbai", "none", 0),
							game.createCard2("diy_kongbai", "none", 0),
							game.createCard2("diy_kongbai", "none", 0),
						];
						await player.gain(cards, "gain2");
					},
				},
				write: {
					audio: "yingyuan",
					equipSkill: true,
					enable: "phaseUse",
					filter(event, player) {
						return player.hasCards("h", c => c.name === "diy_kongbai") && getKongbaiCardList(player).length > 0;
					},
					async content(event, trigger, player) {
						const kongbaiCard = player.getCards("h", c => c.name === "diy_kongbai")[0];
						if (!kongbaiCard) {
							return;
						}
						const opts = getKongbaiCardList(player);
						if (!opts.length) {
							return;
						}
						const vcards = opts.map(o => [o.typeLabel, "", o.name, o.nature ?? ""]);
						const { bool, links } =
							(await player
								.chooseButton(["神笔：选择将【空白牌】书写并使用的牌（本回合每种牌名限一次）", [vcards, "vcard"]], true)
								.set("ai", (button: any) => {
									const name = button.link[2];
									const nature = button.link[3] || undefined;
									const base = player.getUseValue(nature ? { name, nature, isCard: true } : { name, isCard: true });
									if (base <= 0) {
										return 0;
									}
									let bonus = 0;
									if (name === "wuzhong") {
										bonus = 5;
									} else if (name === "shunshou" || name === "guohe") {
										bonus = 3;
									} else if (name === "jiu" && (player.countCards("h", c => c.name === "diy_kongbai") >= 2 || player.hasCards("h", "sha"))) {
										bonus = 3.5;
									} else if (name === "sha") {
										bonus = nature ? 1.8 : 1.0;
									}
									return base + bonus;
								})
								.forResult()) ?? {};
						if (!bool || !links?.length) {
							return;
						}
						const chosenName: string = links[0][2];
						const chosenNature: string | undefined = links[0][3] || undefined;
						const key = chosenNature ? `${chosenName}_${chosenNature}` : chosenName;
						if (!Array.isArray(player.storage.diy_shenbi_equip_used)) {
							player.storage.diy_shenbi_equip_used = [];
						}
						player.storage.diy_shenbi_equip_used.add(key);
						const vcard = chosenNature ? { name: chosenName, nature: chosenNature } : { name: chosenName };
						await player.chooseUseTarget(vcard, [kongbaiCard], true);
					},
					ai: {
						order: 7.6,
						result: {
							player(player) {
								const opts = getKongbaiCardList(player);
								if (!opts.length) {
									return 0;
								}
								let best = 0;
								for (const o of opts) {
									const v = player.getUseValue(o.nature ? { name: o.name, nature: o.nature, isCard: true } : { name: o.name, isCard: true });
									if (v > best) {
										best = v;
									}
								}
								return best > 0.5 ? 1 : 0;
							},
						},
					},
				},
			},
		},
		diy_hunyuan: {
			audio: "zishu",
			trigger: {
				target: "useCardToTargeted",
			},
			filter(event, player) {
				const rec: Record<string, number> | undefined = player.storage.diy_zishu_records;
				return Boolean(rec && event.card && (rec[event.card.name] ?? 0) > 0);
			},
			async cost(event, trigger, player) {
				const name = trigger.card.name;
				const count = player.storage.diy_zishu_records?.[name] ?? 0;
				const { bool } =
					(await player
						.chooseBool(`混元：是否清除【${get.translation(name)}】的 ${count} 次自书记录，摸 ${count} 张牌并取消此牌对你的目标？`)
						.set("ai", () => {
							const eff = get.effect(player, trigger.card, trigger.player, player);
							if (eff < 0) {
								return true;
							}
							return count >= 2;
						})
						.forResult()) ?? {};
				event.result = { bool: Boolean(bool) };
			},
			async content(event, trigger, player) {
				const name = trigger.card.name;
				const count = player.storage.diy_zishu_records?.[name] ?? 0;
				if (count <= 0) {
					return;
				}
				delete player.storage.diy_zishu_records[name];
				player.markSkill("diy_zishu");
				trigger.getParent().excluded.add(player);
				await player.draw(count);
			},
			ai: {
				threaten: 1.6,
			},
		},

		// ================= 魔貂蝉 =================
		diy_swyl_huo: {
			charlotte: true,
			marktext: "惑",
			intro: {
				name: "惑",
				content: "已被魔貂蝉迷惑（持续至魔貂蝉下回合开始时清除）",
			},
		},
		diy_swyl_lijian: {
			audio: "lijian",
			enable: "phaseUse",
			usable: 2,
			position: "h",
			selectCard: 1,
			filterCard: true,
			selectTarget: 1,
			filterTarget(card, player, target) {
				if (target === player) {
					return false;
				}
				const usedTargets: Player[] = player.storage.diy_swyl_lijian_targets ?? [];
				return !usedTargets.includes(target);
			},
			check(card) {
				const player = get.player();
				// 优先把低价值或对方难用出的牌交出去挂“惑”，保留高价值保命/爆发牌
				if (card.name === "tao" || card.name === "wuxie") {
					return player.countCards("h") >= 5 ? 3 : 0;
				}
				return 7 - get.value(card, player);
			},
			async content(event, trigger, player) {
				const target: Player | undefined = event.targets?.[0];
				const cards: Card[] = event.cards ?? [];
				if (!target || !target.isIn() || !cards.length) {
					return;
				}
				if (!Array.isArray(player.storage.diy_swyl_lijian_targets)) {
					player.storage.diy_swyl_lijian_targets = [];
				}
				player.storage.diy_swyl_lijian_targets.add(target);
				await player.give(cards, target, false);
				if (!target.isIn()) {
					return;
				}
				if (!target.hasMark("diy_swyl_huo")) {
					target.addMark("diy_swyl_huo", 1);
				}
				if (!Array.isArray(player.storage.diy_swyl_huo_owners)) {
					player.storage.diy_swyl_huo_owners = [];
				}
				player.storage.diy_swyl_huo_owners.add(target);
				const inHand = cards.filter(c => target.getCards("h").includes(c));
				if (inHand.length) {
					target.addGaintag(inHand, "diy_swyl_huo_card");
					for (const c of inHand) {
						c.storage = c.storage || {};
						c.storage._diyHuoTag = { owner: target, dchan: player };
					}
				}
			},
			group: ["diy_swyl_lijian_clear", "diy_swyl_lijian_duel", "diy_swyl_lijian_draw"],
			subSkill: {
				clear: {
					trigger: {
						player: ["phaseBegin", "phaseAfter", "dieBefore"],
					},
					forced: true,
					silent: true,
					async content(event, trigger, player) {
						if (trigger.name === "phase" && event.triggername === "phaseAfter") {
							player.storage.diy_swyl_lijian_targets = [];
							return;
						}
						// 下回合开始或死亡前自然清除所有“惑”标记与 gaintag（不触发【惑心】失去体力）
						const owners: Player[] = (player.storage.diy_swyl_huo_owners ?? []).slice();
						player.storage.diy_swyl_huo_owners = [];
						for (const t of owners) {
							if (!t) {
								continue;
							}
							t.storage._diy_huo_clearing = true;
							try {
								if (t.hasMark("diy_swyl_huo")) {
									t.clearMark("diy_swyl_huo");
								}
								const tagged = t
									.getCards("hej")
									.filter(c => c.hasGaintag("diy_swyl_huo_card") || c.storage?._diyHuoTag?.dchan === player);
								for (const c of tagged) {
									if (c.storage?._diyHuoTag) {
										delete c.storage._diyHuoTag;
									}
								}
								if (tagged.length) {
									t.removeGaintag("diy_swyl_huo_card", tagged);
								}
							} finally {
								delete t.storage._diy_huo_clearing;
							}
						}
					},
				},
				duel: {
					audio: "lijian",
					trigger: {
						global: "damageSource",
					},
					filter(event, player) {
						const src: Player | undefined = event.source;
						const victim: Player | undefined = event.player;
						if (!src || !src.isIn() || !src.hasMark("diy_swyl_huo")) {
							return false;
						}
						if (!victim || (victim !== player && !victim.hasMark("diy_swyl_huo"))) {
							return false;
						}
						// 防无限套娃递归：由【离间】视为使用的【决斗】造成的伤害不再触发
						if (event.card && (event.card as any)._diyLijianDuel) {
							return false;
						}
						const useParent = event.getParent("useCard");
						if (useParent && ((useParent as any)._diyLijianDuel || useParent.card?._diyLijianDuel)) {
							return false;
						}
						return game.hasPlayer(
							p => p !== src && p.isIn() && p.hasMark("diy_swyl_huo") && p.canUse({ name: "juedou", isCard: true }, src, false)
						);
					},
					async cost(event, trigger, player) {
						const src: Player = trigger.source;
						const res =
							(await player
								.chooseTarget({
									prompt: `离间：可选择另一名“惑”角色，令其视为对${get.translation(src)}使用一张【决斗】`,
									filterTarget(card, p, target) {
										return (
											target !== src &&
											target.isIn() &&
											target.hasMark("diy_swyl_huo") &&
											target.canUse({ name: "juedou", isCard: true }, src, false)
										);
									},
									ai(target) {
										const attSrc = get.attitude(player, src);
										const attT = get.attitude(player, target);
										if (attSrc < 0 && attT < 0) {
											return 10 + target.countCards("h");
										}
										if (attSrc < 0 && attT > 0 && target.countCards("h", { name: "sha" }) >= 2) {
											return 4;
										}
										return 0;
									},
								})
								.forResult()) ?? {};
						event.result = {
							bool: Boolean(res.bool && res.targets?.length),
							targets: res.targets?.slice() ?? [],
						};
					},
					async content(event, trigger, player) {
						const dueler: Player | undefined = event.targets?.[0];
						const src: Player | undefined = trigger.source;
						if (!dueler || !dueler.isIn() || !src || !src.isIn()) {
							return;
						}
						const duelCard: any = { name: "juedou", isCard: true, _diyLijianDuel: true };
						const next: any = dueler.useCard(duelCard, src, false);
						next._diyLijianDuel = true;
						next._diyLijianOwner = player;
						await next;
					},
				},
				draw: {
					audio: "biyue",
					trigger: {
						global: "respond",
					},
					forced: true,
					silent: true,
					filter(event, player) {
						if (event.card?.name !== "sha") {
							return false;
						}
						const useParent: any = event.getParent("useCard");
						return Boolean(useParent && useParent._diyLijianDuel && useParent._diyLijianOwner === player);
					},
					async content(event, trigger, player) {
						await player.draw(1);
					},
				},
			},
			ai: {
				order: 7.2,
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						// 优先给两名敌方核心各挂 1 个“惑”
						return target.hasMark("diy_swyl_huo") ? 0 : -2.6;
					},
				},
				threaten: 2.1,
			},
		},
		diy_swyl_huoxin: {
			audio: "biyue",
			locked: true,
			group: ["diy_swyl_huoxin_use", "diy_swyl_huoxin_lose", "diy_swyl_huoxin_target"],
			subSkill: {
				use: {
					audio: "lijian",
					trigger: {
						global: "phaseUseBegin",
					},
					forced: true,
					filter(event, player) {
						const target: Player | undefined = event.player;
						if (!target || target === player || !target.isIn() || !target.hasMark("diy_swyl_huo")) {
							return false;
						}
						return target
							.getCards("h")
							.some(c => c.hasGaintag("diy_swyl_huo_card") || c.storage?._diyHuoTag?.dchan === player);
					},
					async content(event, trigger, player) {
						const target: Player = trigger.player;
						const hand = target.getCards("h");
						if (!hand.length) {
							return;
						}
						const isHuoCard = (c: Card) => c.hasGaintag("diy_swyl_huo_card") || c.storage?._diyHuoTag?.dchan === player;
						const playable = hand.filter(
							c =>
								!isHuoCard(c) &&
								lib.filter.cardEnabled(c, target, "forceEnable") &&
								lib.filter.cardUsable(c, target) &&
								target.hasUseTarget(c)
						);
						if (!playable.length) {
							if (player.isUnderControl(true)) {
								await player.viewHandcards(target);
							}
							return;
						}
						const pickRes =
							(await player
								.chooseCardButton({
									prompt: `惑心：观看${get.translation(target)}的手牌，可选择其中一张非“惑”手牌令其使用`,
									cards: hand,
									select: [0, 1],
									filterButton(button) {
										return playable.includes(button.link);
									},
									ai(button) {
										const c: Card = button.link;
										const attT = get.attitude(player, target);
										if (attT >= 0) {
											return 0;
										}
										// 避免帮敌方白嫖无中生有、五谷或装备高价值防具
										if (c.name === "wuzhong" || c.name === "wugu" || c.name === "tao" || get.type(c) === "equip") {
											return 0;
										}
										// 优先消耗敌方伤害牌或强控牌打向敌方队友
										if (c.name === "sha" || c.name === "juedou" || c.name === "guohe" || c.name === "shunshou" || c.name === "huogong") {
											const canHitAllyOfTarget = game.hasPlayer(
												p =>
													p !== target &&
													get.attitude(player, p) < 0 &&
													lib.filter.targetEnabled2(c, target, p) &&
													lib.filter.targetInRange(c, target, p)
											);
											return canHitAllyOfTarget ? 9 : 1;
										}
										return 3;
									},
								})
								.forResult()) ?? {};
						if (!pickRes.bool || !pickRes.links?.length) {
							return;
						}
						const chosen: Card = pickRes.links[0];
						if (!target.getCards("h").includes(chosen)) {
							return;
						}
						const info = get.info(chosen);
						const rawSelect = typeof info?.selectTarget === "function" ? info.selectTarget(chosen, target) : info?.selectTarget;
						if (rawSelect === -1 || info?.notarget) {
							const autoTargets = game.filterPlayer(
								p => lib.filter.targetEnabled2(chosen, target, p) && lib.filter.targetInRange(chosen, target, p)
							);
							if (autoTargets.length) {
								await target.useCard(chosen, autoTargets);
							}
							return;
						}
						const validTargets = game.filterPlayer(
							p => lib.filter.targetEnabled2(chosen, target, p) && lib.filter.targetInRange(chosen, target, p)
						);
						if (!validTargets.length) {
							return;
						}
						let finalTargets: Player[] = [validTargets[0]];
						if (validTargets.length > 1) {
							const tRes =
								(await player
									.chooseTarget({
										prompt: `惑心：为${get.translation(target)}使用的【${get.translation(chosen)}】选择目标`,
										forced: true,
										filterTarget(card, p, t) {
											return validTargets.includes(t);
										},
										ai(t) {
											const eff = get.effect(t, chosen, target, player);
											return eff;
										},
									})
									.forResult()) ?? {};
							if (tRes.bool && tRes.targets?.length) {
								finalTargets = tRes.targets;
							}
						}
						if (finalTargets.length && target.isIn()) {
							await target.useCard(chosen, finalTargets);
						}
					},
				},
				lose: {
					audio: "lijian",
					trigger: {
						global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					forced: true,
					filter(event, player) {
						return game.hasPlayer(t => {
							if (!t.isIn() || !t.hasMark("diy_swyl_huo") || t.storage._diy_huo_clearing) {
								return false;
							}
							const evt = event.getl?.(t);
							if (!evt) {
								return false;
							}
							const lost: Card[] = [...(evt.hs ?? []), ...(evt.es ?? []), ...(evt.js ?? [])];
							const ownCards = t.getCards("hej");
							return lost.some(
								c => c?.storage?._diyHuoTag?.owner === t && c.storage?._diyHuoTag?.dchan === player && !ownCards.includes(c)
							);
						});
					},
					async content(event, trigger, player) {
						const affected = game.filterPlayer(t => {
							if (!t.isIn() || !t.hasMark("diy_swyl_huo") || t.storage._diy_huo_clearing) {
								return false;
							}
							const evt = trigger.getl?.(t);
							if (!evt) {
								return false;
							}
							const lost: Card[] = [...(evt.hs ?? []), ...(evt.es ?? []), ...(evt.js ?? [])];
							const ownCards = t.getCards("hej");
							return lost.some(
								c => c?.storage?._diyHuoTag?.owner === t && c.storage?._diyHuoTag?.dchan === player && !ownCards.includes(c)
							);
						});
						for (const t of affected) {
							const evt = trigger.getl?.(t);
							const lost: Card[] = [...(evt?.hs ?? []), ...(evt?.es ?? []), ...(evt?.js ?? [])];
							const ownCards = t.getCards("hej");
							let count = 0;
							for (const c of lost) {
								if (c?.storage?._diyHuoTag?.owner === t && c.storage?._diyHuoTag?.dchan === player && !ownCards.includes(c)) {
									delete c.storage._diyHuoTag;
									count++;
								}
							}
							if (count > 0 && t.isIn()) {
								await t.loseHp(count);
							}
						}
					},
				},
				target: {
					audio: "biyue",
					trigger: {
						target: "useCardToTargeted",
					},
					forced: true,
					filter(event, player) {
						if (!event.player || event.player === player || !event.card) {
							return false;
						}
						if (get.tag(event.card, "damage") <= 0) {
							return false;
						}
						const isHuoCard = (c: Card) => c.hasGaintag("diy_swyl_huo_card") || c.storage?._diyHuoTag?.dchan === player;
						return game.hasPlayer(
							t => t !== player && t.isIn() && t.hasMark("diy_swyl_huo") && t.hasCard(c => !isHuoCard(c), "he")
						);
					},
					async content(event, trigger, player) {
						const isHuoCard = (c: Card) => c.hasGaintag("diy_swyl_huo_card") || c.storage?._diyHuoTag?.dchan === player;
						const candidates = game.filterPlayer(
							t => t !== player && t.isIn() && t.hasMark("diy_swyl_huo") && t.hasCard(c => !isHuoCard(c), "he")
						);
						if (!candidates.length) {
							return;
						}
						let chosen: Player = candidates[0];
						if (candidates.length > 1) {
							const tRes =
								(await player
									.chooseTarget({
										prompt: "惑心：选择一名“惑”角色，令其将一张非“惑”牌交给你",
										forced: true,
										filterTarget(card, p, target) {
											return candidates.includes(target);
										},
										ai(target) {
											const att = get.attitude(player, target);
											return att < 0 ? -att * 3 + target.countCards("he") : -att;
										},
									})
									.forResult()) ?? {};
							if (tRes.bool && tRes.targets?.length) {
								chosen = tRes.targets[0];
							}
						}
						if (!chosen || !chosen.isIn() || !player.isIn()) {
							return;
						}
						const nonHuo = chosen.getCards("he", c => !isHuoCard(c));
						if (!nonHuo.length) {
							return;
						}
						let giveCards: Card[] = [nonHuo[0]];
						if (nonHuo.length > 1) {
							const cRes =
								(await chosen
									.chooseCard({
										prompt: `惑心：请选择一张非“惑”牌交给${get.translation(player)}`,
										position: "he",
										selectCard: 1,
										forced: true,
										filterCard(card) {
											return !isHuoCard(card);
										},
										ai(card) {
											const att = get.attitude(chosen, player);
											if (att > 0) {
												return get.value(card, player);
											}
											return 8 - get.value(card, chosen);
										},
									})
									.forResult()) ?? {};
							if (cRes.bool && cRes.cards?.length) {
								giveCards = cRes.cards.slice();
							}
						}
						if (giveCards.length && chosen.isIn() && player.isIn()) {
							await chosen.give(giveCards, player, false);
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
	},
	translate: {
		diy_swyl_modiaochan: "魔貂蝉",
		diy_swyl_huo: "惑",
		diy_swyl_lijian: "离间",
		diy_swyl_lijian_clear: "离间",
		diy_swyl_lijian_duel: "离间",
		diy_swyl_lijian_draw: "离间",
		diy_swyl_lijian_info:
			"出牌阶段限两次，你可以将一张手牌交给一名本回合未以此法获得过牌的其他角色并令其获得“惑”标记（持续至你下回合开始时清除，自然清除不触发【惑心】失去体力）。当一名“惑”角色对你或另一名“惑”角色造成非此技能【决斗】伤害后，你可以令另一名“惑”角色视为对其使用一张【决斗】，此【决斗】结算中每打出一张【杀】，你摸一张牌。",
		diy_swyl_huoxin: "惑心",
		diy_swyl_huoxin_use: "惑心",
		diy_swyl_huoxin_lose: "惑心",
		diy_swyl_huoxin_target: "惑心",
		diy_swyl_huoxin_info:
			"锁定技，“惑”角色出牌阶段开始时，若其手牌中仍有“惑”牌，你观看其所有手牌并可令其使用其中一张非“惑”手牌（遵守其距离与次数限制）。当“惑”牌离开其区域时（自然清除除外），其失去1点体力。当你成为其他角色使用伤害牌的目标后，你令一名“惑”角色将一张非“惑”牌交给你。",
		diy_swyl_shen_zhangjiao: "神张角",
		diy_swyl_shenmaliang: "神马良",
		diy_pomo: "泼墨",
		diy_pomo_bg: "墨",
		diy_pomo_info:
			"出牌阶段，你可以将【泼墨】当作任意一张本回合未以此法使用过的普通锦囊牌（不含【南蛮入侵】【万箭齐发】【无懈可击】）使用。其他角色以此法使用后，实体【泼墨】归还给神马良并记录转化牌名。",
		diy_shenbi_card: "神笔",
		diy_shenbi_card_bg: "笔",
		diy_shenbi_card_info:
			"宝物牌（神马良专属，离开其装备区时立即销毁）。摸牌阶段开始前，你可以跳过摸牌阶段改为获得3张【空白牌】；出牌阶段，你可以将【空白牌】当作任意一张本回合未以此法使用过的基本牌或普通锦囊牌（不含群体伤害锦囊）使用。",
		diy_kongbai: "空白牌",
		diy_kongbai_bg: "白",
		diy_kongbai_info: "神马良【神笔】生成的无花色无点数空白牌，可用于【神笔】书写转化；进入弃牌堆时立即销毁移出游戏。",
		_diy_pomo_use: "泼墨",
		diy_zishu: "自书",
		diy_zishu_info:
			"锁定技，游戏开始时，你将6张无花色无点数的【泼墨】随机洗入牌堆；你的【泼墨】不计入手牌上限。每当任意角色将【泼墨】转化使用时，你记录该牌名及次数。",
		diy_shenbi: "神笔",
		diy_shenbi_info:
			"锁定技，准备阶段，若你的宝物栏为空且未废除，你装备专属宝物【神笔】（离开你的装备区时立即销毁）。",
		diy_shenbi_equip: "神笔",
		diy_shenbi_equip_draw: "神笔",
		diy_shenbi_equip_write: "神笔",
		diy_hunyuan: "混元",
		diy_hunyuan_info:
			"当你成为牌的目标后，若此牌牌名在你的【自书】记录中（记录次数为X），你可以清除该牌名的全部记录，摸X张牌并取消此牌对你的目标。",
		diy_shenzhangjiao_shandian: "閃電",
		diy_shenzhangjiao_shandian_bg: "雷",
		diy_shenzhangjiao_shandian_info:
			"神张角幻化专属延时锦囊（♠9）：神张角死亡前不可被弃置、获得、重铸、拆除或移出游戏。判定时持续翻牌直至翻出【闪】或牌堆耗尽；若翻出【闪】，神张角令判定角色获得其中至多五张判定牌或受到其手牌中【闪】数量（至少1）点雷电伤害；结算后顺延传给下家。",
		diy_swyl_wangyu: "亡语",
		diy_swyl_wangyu_info:
			"锁定技，游戏开始时，移除牌堆中所有【闪电】，你可以将任意张初始手牌交给任意名角色，然后你离开游戏（不计座次距离、跳过回合且不能成为目标），并将一张不可被移动或拆除的专属【闪电】置入1号位判定区。当判定区有此专属【闪电】的角色死亡时，你同步死亡。",
		diy_swyl_tianfa: "天罚",
		diy_swyl_tianfa_info:
			"锁定技，专属【闪电】的判定生效条件改为“判定牌为【闪】”。若不为【闪】则持续判定直至翻出【闪】或牌堆耗尽。若判出【闪】，你选择一项：1.令判定角色获得本次翻出的至多五张判定牌；2.令其受到X点雷电伤害（X为其手牌中【闪】的数量，至少为1）。结算后专属【闪电】直接顺延传给下家。",
		diy_swyl_shen_xuyou: "神许攸",
		diy_swyl_hunxiao: "昏晓",
		diy_swyl_hunxiao_info:
			"转换技，你使用或打出共计三张牌后，你可以摸两张牌并：阳，失去【黄昏】并获得【破晓】；阴，失去【破晓】并获得【黄昏】。游戏开始时或你受到伤害后，你也可发动本技能但不摸牌。每回合结束阶段，你摸X张牌（X为本回合你发动此技能的次数）。",
		diy_swyl_tuichen: "推陈",
		diy_swyl_tuichen_info:
			"出牌阶段（不限次数），你可以将自己任意张牌置入弃牌堆，亮出牌堆顶等量张牌，你可以使用其中任意张牌（遵守距离与次数限制），然后将剩余的牌置于牌堆底。",
		diy_swyl_poxiao: "破晓",
		diy_swyl_poxiao_info:
			"你的手牌数变化后，若你手牌中两种颜色的牌数相等，你可以展示所有手牌并视为使用其中一张展示牌（每种牌名每回合限通过此技能使用一次）。",
		diy_swyl_huanghun: "黄昏",
		diy_swyl_huanghun_info:
			"你使用牌时，你可以打出一张基本牌（计入【昏晓】计数）令手牌数与你不等的目标不可响应此牌；若有其他角色手牌数与你相等，你使用牌无次数限制。",
	},
};

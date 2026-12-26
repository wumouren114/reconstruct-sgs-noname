import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

export const sftxPack: PackBundle = {
	sortKey: "reconstruct_sgs_sftx",
	sortName: "三分天下",
	character: {
		diy_sftx_sunquan: {
			sex: "male",
			group: "wu",
			hp: 4,
			skills: ["diy_sftx_tongye", "diy_sftx_zongheng", "diy_sftx_yuhui"],
			isZhugong: true,
			img: "extension/reconstruct_sgs/image/character/diy_sftx_sunquan.webp",
		},
		diy_sftx_liubei: {
			sex: "male",
			group: "shu",
			hp: 4,
			skills: ["diy_sftx_renwang", "diy_sftx_naxian", "diy_sftx_jijiang"],
			isZhugong: true,
			img: "extension/reconstruct_sgs/image/character/diy_sftx_liubei.webp",
		},
		diy_sftx_caocao: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_dingzhi", "diy_caiji", "diy_chuansi"],
			isZhugong: true,
			img: "extension/reconstruct_sgs/image/character/diy_sftx_caocao.webp",
		},
	},
	characterTitle: {
		diy_sftx_sunquan: "权御江表",
		diy_sftx_liubei: "昭烈帝",
		diy_sftx_caocao: "魏武雄心",
	},
	skill: {
		diy_sftx_tongye: {
			audio: "zhiheng",
			forced: true,
			marktext: "业",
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
			group: ["diy_sftx_tongye_start", "diy_sftx_tongye_discard", "diy_sftx_tongye_full"],
			subSkill: {
				start: {
					audio: "zhiheng",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					filter(event, player) {
						return (event.name !== "phase" || game.phaseNumber === 0) && player.hasCards("he", card => lib.filter.cardDiscardable(card, player));
					},
					async content(event, trigger, player) {
						const { bool, cards } = (await player
							.chooseToDiscard({
								prompt: "统业：你可以弃置任意张牌并摸等量的牌",
								position: "he",
								selectCard: [1, Infinity],
								ai(card) {
									return 6 - get.value(card);
								},
							})
							.forResult()) ?? {};
						if (bool && cards?.length) {
							await player.draw(cards.length);
						}
					},
				},
				discard: {
					audio: "zhiheng",
					trigger: {
						player: "loseAfter",
						global: ["loseAsyncAfter"],
					},
					forced: true,
					filter(event, player) {
						if (event.name !== "discard" && event.getParent()?.name !== "discard") {
							return false;
						}
						const evt = event.getl(player);
						if (!evt || !evt.cards2?.length) {
							return false;
						}
						const available = evt.cards2.filter(card => get.position(card, true) === "d");
						return Math.floor(evt.cards2.length / 2) > 0 && available.length > 0;
					},
					async content(event, trigger, player) {
						const evt = trigger.getl(player);
						if (!evt?.cards2?.length) {
							return;
						}
						const available = evt.cards2.filter(card => get.position(card, true) === "d");
						const count = Math.min(Math.floor(evt.cards2.length / 2), available.length);
						if (count <= 0) {
							return;
						}
						let chosen = available.slice(0, count);
						if (available.length > count) {
							const { bool, links } = (await player
								.chooseCardButton({
									prompt: `统业：选择${count}张牌置于武将牌上作为“业”`,
									cards: available,
									select: count,
									forced: true,
									ai(button) {
										return get.value(button.link, player);
									},
								})
								.forResult()) ?? {};
							if (bool && links?.length) {
								chosen = links;
							}
						}
						await player.addToExpansion({
							cards: chosen,
							source: player,
							animate: "give",
							gaintag: ["diy_sftx_tongye"],
						});
					},
				},
				full: {
					audio: "zhiheng",
					trigger: {
						player: "addToExpansionAfter",
					},
					forced: true,
					filter(event, player) {
						return player.getExpansions("diy_sftx_tongye").length >= 8;
					},
					async content(event, trigger, player) {
						while (player.getExpansions("diy_sftx_tongye").length >= 8) {
							const exps = player.getExpansions("diy_sftx_tongye");
							const removeNum = Math.ceil(exps.length / 2);
							const { bool, links } = (await player
								.chooseCardButton({
									prompt: `统业：“业”已达8张，移出${removeNum}张“业”并摸两张牌`,
									cards: exps,
									select: removeNum,
									forced: true,
									ai(button) {
										return 10 - get.value(button.link, player);
									},
								})
								.forResult()) ?? {};
							const toRemove = bool && links?.length ? links : exps.slice(0, removeNum);
							await player.loseToDiscardpile({ cards: toRemove });
							await player.draw(2);
						}
					},
				},
			},
			ai: {
				threaten: 1.6,
			},
		},
		diy_sftx_zongheng: {
			audio: "zhiheng",
			group: ["diy_sftx_zongheng_zhiheng"],
			enable: "chooseToUse",
			expand_pile: "diy_sftx_tongye",
			filter(event, player) {
				const inTargetPhase =
					event.getParent("phaseJudge")?.name === "phaseJudge" ||
					event.getParent("phaseUse")?.name === "phaseUse" ||
					event.getParent("phaseJieshu")?.name === "phaseJieshu";
				if (!inTargetPhase) {
					return false;
				}
				const exps = player.getExpansions("diy_sftx_tongye");
				if (!exps.length) {
					return false;
				}
				return exps.some(card => event.filterCard(get.autoViewAs(card, []), player, event));
			},
			filterCard(card, player) {
				if (!player.getExpansions("diy_sftx_tongye").includes(card)) {
					return false;
				}
				const vcard = get.autoViewAs(card, []);
				const evt = get.event();
				const backupFilter = evt._backup?.filterCard;
				if (typeof backupFilter === "function") {
					return backupFilter(vcard, player, evt);
				}
				return player.hasUseTarget(vcard);
			},
			position: "x",
			selectCard: 1,
			discard: false,
			lose: false,
			viewAs(cards) {
				if (!cards?.length) {
					return null;
				}
				const card = cards[0];
				return {
					name: card.name,
					suit: card.suit,
					number: card.number,
					nature: card.nature,
					isCard: true,
				};
			},
			onuse(result, player) {
				if (result.cards?.length) {
					const toRemove = result.cards.slice();
					result.cards = [];
					player.loseToDiscardpile({ cards: toRemove });
				}
			},
			prompt: "选择一张“业”，视为使用此牌并将其移出“业”",
			check(card) {
				const player = get.player();
				return player.getUseValue(get.autoViewAs(card, []));
			},
			subSkill: {
				zhiheng: {
					audio: "zhiheng",
					trigger: {
						player: "chooseToUseBefore",
					},
					filter(event, player) {
						if (player.hasSkill("diy_sftx_zongheng_used")) {
							return false;
						}
						const inTargetPhase =
							event.getParent("phaseJudge")?.name === "phaseJudge" ||
							event.getParent("phaseUse")?.name === "phaseUse" ||
							event.getParent("phaseJieshu")?.name === "phaseJieshu";
						if (!inTargetPhase) {
							return false;
						}
						return player.hasCards("he", card => lib.filter.cardDiscardable(card, player));
					},
					async cost(event, trigger, player) {
						const inJudge = trigger.getParent("phaseJudge")?.name === "phaseJudge";
						const curYe = player.getExpansions("diy_sftx_tongye").length;
						const totalDiscardable = player.countDiscardableCards(player, "he");
						event.result = await player
							.chooseToDiscard({
								prompt: "纵横：你可以先发动一次“制衡”（弃置任意张牌并摸等量张牌）",
								position: "he",
								selectCard: [1, Infinity],
								chooseonly: true,
								ai(card) {
									// 判定阶段除非判定区有乐且手里无无懈，否则留到出牌阶段摸2牌后再制衡
									if (inJudge && (!player.hasJudge("lebu") || player.hasCards("h", "wuxie"))) {
										return 0;
									}
									if (player.countCards("h") <= 1 && curYe >= 4) {
										return 0;
									}
									const selected = ui.selected.cards.length;
									// 若“业”>=6 且可凑满 8 张触发额外摸 2 牌，提高弃牌阈值冲 8
									const needFor8 = Math.max(0, 2 * (8 - curYe));
									if (curYe >= 6 && totalDiscardable >= needFor8 && selected < needFor8) {
										return 6.8 - get.value(card);
									}
									// 凑偶数张弃牌（每 2 张白赚 1 张可用“业”牌）
									if (selected % 2 === 1 && !((card.name === "tao" || card.name === "jiu") && player.isDamaged()) && card.name !== "wuzhong") {
										return 7.2 - get.value(card);
									}
									return 6.2 - get.value(card);
								},
							})
							.forResult();
					},
					async content(event, trigger, player) {
						player.addTempSkill("diy_sftx_zongheng_used", "phaseChange");
						await player.discard({
							cards: event.cards,
							discarder: player,
						});
						await player.draw(event.cards.length);
					},
				},
				used: {
					charlotte: true,
				},
			},
			ai: {
				order(item, player) {
					const exps = player.getExpansions("diy_sftx_tongye");
					let best = 0;
					for (const c of exps) {
						const vcard = get.autoViewAs(c, []);
						if (player.getUseValue(vcard) > 0) {
							const ord = get.order(vcard, player) || 4;
							if (ord > best) {
								best = ord;
							}
						}
					}
					return best;
				},
				result: {
					player(player) {
						const exps = player.getExpansions("diy_sftx_tongye");
						return exps.some(c => player.getUseValue(get.autoViewAs(c, [])) > 0) ? 1.5 : 0;
					},
				},
				threaten: 1.8,
				save: true,
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag) {
					const exps = player.getExpansions("diy_sftx_tongye");
					if (!exps.length) {
						return false;
					}
					if (tag === "save") {
						return exps.some(card => card.name === "tao" || card.name === "jiu");
					}
					if (tag === "respondSha") {
						return exps.some(card => card.name === "sha");
					}
					if (tag === "respondShan") {
						return exps.some(card => card.name === "shan");
					}
					return true;
				},
			},
		},
		diy_sftx_yuhui: {
			audio: "jiuyuan",
			zhuSkill: true,
			round: 1,
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				return (
					player.hasZhuSkill("diy_sftx_yuhui") &&
					event.player !== player &&
					event.player.isIn() &&
					event.player.group === "wu" &&
					event.player.hasCards("he")
				);
			},
			check(event, player) {
				return get.attitude(player, event.player) > 0;
			},
			logTarget: "player",
			prompt2(event) {
				return `令${get.translation(event.player)}将一张牌置入你的“业”，然后其发动一次至多弃3张牌的“制衡”`;
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				const { bool, cards } = (await target
					.chooseCard({
						prompt: `御麾：选择一张牌置入${get.translation(player)}的“业”`,
						position: "he",
						selectCard: 1,
						forced: true,
						ai(card) {
							return 6 - get.value(card);
						},
					})
					.forResult()) ?? {};
				if (bool && cards?.length) {
					await player.addToExpansion({
						cards,
						source: target,
						animate: "give",
						gaintag: ["diy_sftx_tongye"],
					});
				}
				if (target.isIn() && target.hasCards("he", card => lib.filter.cardDiscardable(card, target))) {
					const res = (await target
						.chooseToDiscard({
							prompt: "御麾：你可以弃置至多3张牌并摸等量的牌",
							position: "he",
							selectCard: [1, 3],
							ai(card) {
								return 6 - get.value(card);
							},
						})
						.forResult()) ?? {};
					if (res.bool && res.cards?.length) {
						await target.draw(res.cards.length);
					}
				}
			},
			ai: {
				threaten: 1.5,
			},
		},

		// ================= 刘备 =================
		diy_sftx_renwang: {
			audio: "rende",
			group: ["diy_sftx_renwang_round", "diy_sftx_renwang_markWugu", "diy_sftx_renwang_recycle"],
			subSkill: {
				round: {
					audio: "rende",
					trigger: {
						global: "roundStart",
					},
					forced: true,
					async content(event, trigger, player) {
						await player.draw(5);
						const putCount = Math.min(5, player.countCards("h"));
						if (putCount > 0) {
							const { bool, cards } = (await player
								.chooseCard({
									prompt: `仁望：选择${putCount}张手牌置于牌堆顶`,
									position: "h",
									selectCard: putCount,
									forced: true,
									ai(card) {
										return 8 - get.value(card);
									},
								})
								.forResult()) ?? {};
							const toPut: Card[] = bool && cards?.length ? cards.slice() : player.getCards("h").slice(0, putCount);
							if (toPut.length) {
								await player.lose({
									cards: toPut,
									position: ui.ordering,
								});
								// 先将选中的至多 5 张牌置入牌堆顶，再用原生 chooseToGuanxing(count) 完整展示全部 5 张供调整顺序
								for (let i = toPut.length - 1; i >= 0; i--) {
									ui.cardPile.insertBefore(toPut[i], ui.cardPile.firstChild);
								}
								if (toPut.length > 1) {
									await player
										.chooseToGuanxing(toPut.length)
										.set("prompt", `仁望：调整这${toPut.length}张牌置于牌堆顶的顺序（仅上方顺序有效）`)
										.set("nobottom", true)
										.forResult();
								}
								game.updateRoundNumber();
							}
						}
						if (!player.isIn() || player.maxHp <= 0) {
							return;
						}
						const { bool: tBool, targets } = (await player
							.chooseTarget({
								prompt: `仁望：你可以选择至多${player.maxHp}名角色，视为对这些角色使用一张【五谷丰登】`,
								selectTarget: [1, player.maxHp],
								filterTarget(card, player, target) {
									return lib.filter.targetEnabled2({ name: "wugu", isCard: true }, player, target);
								},
								ai(target) {
									return get.attitude(player, target);
								},
							})
							.forResult()) ?? {};
						if (tBool && targets?.length) {
							await player.useCard({
								card: { name: "wugu", isCard: true },
								targets: targets.sortBySeat(player),
								skill: "diy_sftx_renwang",
								addCount: false,
							});
						}
					},
				},
				markWugu: {
					trigger: {
						global: "gainAfter",
					},
					silent: true,
					filter(event) {
						const useEvt = event.getParent("useCard");
						return Boolean(useEvt && useEvt.skill === "diy_sftx_renwang" && event.cards?.length);
					},
					async content(event, trigger) {
						const receiver = trigger.player;
						const cards: Card[] = trigger.cards ?? [];
						for (const c of cards) {
							c.storage = c.storage || {};
							c.storage.diy_sftx_ren = true;
						}
						if (receiver?.isIn() && cards.length) {
							receiver.addGaintag(cards, "diy_sftx_ren");
						}
					},
				},
				recycle: {
					audio: "rende",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					filter() {
						const discardCards = Array.from(ui.discardPile.childNodes) as Card[];
						return discardCards.some(c => Boolean(c.storage?.diy_sftx_ren));
					},
					async content(event, trigger, player) {
						const renCards = (Array.from(ui.discardPile.childNodes) as Card[]).filter(c => Boolean(c.storage?.diy_sftx_ren));
						if (!renCards.length) {
							return;
						}
						for (const c of renCards) {
							if (c.storage) {
								delete c.storage.diy_sftx_ren;
							}
						}
						await player.gain({
							cards: renCards,
							animate: "gain2",
						});
						player.removeGaintag("diy_sftx_ren", renCards);
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_sftx_naxian: {
			audio: "rende",
			enable: "phaseUse",
			filter(event, player) {
				const canOpt1 =
					!player.storage.diy_sftx_naxian_opt1_used &&
					player.hasCards("h", c => !c.storage?.diy_sftx_ren && !c.hasGaintag("diy_sftx_ren"));
				const canOpt2 =
					player.hasCards("h", c => Boolean(c.storage?.diy_sftx_ren || c.hasGaintag("diy_sftx_ren"))) &&
					game.hasPlayer(p => p !== player && p.isIn());
				return canOpt1 || canOpt2;
			},
			group: ["diy_sftx_naxian_damage", "diy_sftx_naxian_clearPhase", "diy_sftx_naxian_clearRound"],
			async content(event, trigger, player) {
				const canOpt1 =
					!player.storage.diy_sftx_naxian_opt1_used &&
					player.hasCards("h", c => !c.storage?.diy_sftx_ren && !c.hasGaintag("diy_sftx_ren"));
				const canOpt2 =
					player.hasCards("h", c => Boolean(c.storage?.diy_sftx_ren || c.hasGaintag("diy_sftx_ren"))) &&
					game.hasPlayer(p => p !== player && p.isIn());
				const opt1 = "1.将至多两张手牌标记为“仁”";
				const opt2 = "2.交给一名其他角色任意张“仁”";
				let chosen = canOpt1 ? opt1 : opt2;
				if (canOpt1 && canOpt2) {
					const { control } = (await player
						.chooseControl([opt1, opt2])
						.set("prompt", "纳贤：选择一项执行")
						.set("ai", () => {
							const hasFriend = game.hasPlayer(p => p !== player && p.isIn() && get.attitude(player, p) > 0);
							if (hasFriend) {
								return opt2;
							}
							return opt1;
						})
						.forResult()) ?? {};
					if (control) {
						chosen = control;
					}
				}
				if (chosen === opt1 && canOpt1) {
					const { bool, cards } = (await player
						.chooseCard({
							prompt: "纳贤：将至多两张手牌标记为“仁”（本回合此项失效）",
							position: "h",
							selectCard: [1, 2],
							filterCard(card) {
								return !card.storage?.diy_sftx_ren && !card.hasGaintag("diy_sftx_ren");
							},
							ai(card) {
								return 7 - get.value(card);
							},
						})
						.forResult()) ?? {};
					if (bool && cards?.length) {
						player.storage.diy_sftx_naxian_opt1_used = true;
						for (const c of cards) {
							c.storage = c.storage || {};
							c.storage.diy_sftx_ren = true;
						}
						player.addGaintag(cards, "diy_sftx_ren");
						game.log(player, "将", cards.length, "张手牌标记为了“仁”");
					}
				} else if (chosen === opt2 && canOpt2) {
					const { bool, cards, targets } = (await player
						.chooseCardTarget({
							prompt: "纳贤：选择任意张“仁”交给一名其他角色",
							position: "h",
							selectCard: [1, Infinity],
							filterCard(card) {
								return Boolean(card.storage?.diy_sftx_ren || card.hasGaintag("diy_sftx_ren"));
							},
							filterTarget: lib.filter.notMe,
							ai1(card) {
								if (player.isDamaged()) {
									return 10 - get.value(card);
								}
								return 8 - get.value(card);
							},
							ai2(target) {
								return get.attitude(player, target);
							},
						})
						.forResult()) ?? {};
					if (bool && cards?.length && targets?.length) {
						const target = targets[0];
						await player.give(cards, target);
						for (const c of cards) {
							c.storage = c.storage || {};
							c.storage.diy_sftx_ren = true;
						}
						if (target.isIn()) {
							target.addGaintag(cards, "diy_sftx_ren");
						}
						if (!Array.isArray(player.storage.diy_sftx_naxian_allies)) {
							player.storage.diy_sftx_naxian_allies = [];
						}
						player.storage.diy_sftx_naxian_allies.add(target);
						const prev = player.storage.diy_sftx_naxian_given ?? 0;
						const next = prev + cards.length;
						player.storage.diy_sftx_naxian_given = next;
						const recoverTimes = Math.floor(next / 2) - Math.floor(prev / 2);
						if (recoverTimes > 0 && player.isIn() && player.isDamaged()) {
							await player.recover(recoverTimes);
						}
					}
				}
			},
			subSkill: {
				damage: {
					audio: "rende",
					trigger: {
						global: "damageSource",
					},
					filter(event, player) {
						const allies: Player[] = player.storage.diy_sftx_naxian_allies ?? [];
						return Boolean(event.source && allies.includes(event.source));
					},
					check() {
						return true;
					},
					prompt2: "摸一张牌",
					async content(event, trigger, player) {
						await player.draw(1);
					},
				},
				clearPhase: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_sftx_naxian_opt1_used = false;
					},
				},
				clearRound: {
					trigger: {
						global: "roundStart",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_sftx_naxian_allies = [];
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player(player) {
						const hasFriend = game.hasPlayer(p => p !== player && p.isIn() && get.attitude(player, p) > 0);
						if (!hasFriend) {
							return 0;
						}
						const giveThreshold = player.isDamaged() ? 10 : 8;
						const canGiveRen = player.hasCards("h", c => Boolean(c.storage?.diy_sftx_ren || c.hasGaintag("diy_sftx_ren")) && get.value(c) < giveThreshold);
						if (canGiveRen) {
							return 2;
						}
						const canMark =
							!player.storage.diy_sftx_naxian_opt1_used &&
							player.hasCards("h", c => !c.storage?.diy_sftx_ren && !c.hasGaintag("diy_sftx_ren") && get.value(c) < 7);
						if (canMark && player.countCards("h") >= 2) {
							return 1.5;
						}
						return 0;
					},
				},
				threaten: 1.7,
			},
		},
		diy_sftx_jijiang: {
			audio: "jijiang1",
			zhuSkill: true,
			round: 1,
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				if (!player.hasZhuSkill("diy_sftx_jijiang")) {
					return false;
				}
				return event.player !== player && event.player.isIn() && event.player.group === "shu";
			},
			async cost(event, trigger, player) {
				const shu = trigger.player;
				const hasMyRen = player.hasCards("h", c => Boolean(c.storage?.diy_sftx_ren || c.hasGaintag("diy_sftx_ren")));
				const canSha = game.hasPlayer(t => t !== shu && shu.canUse({ name: "sha", isCard: true }, t, false));
				const controls: string[] = [];
				const opt1 = "1.清除手中所有“仁”，令其交出全部非“仁”手牌";
				const opt2 = "2.令其视为对你指定的角色使用无距离限制的【杀】";
				if (hasMyRen) {
					controls.push(opt1);
				}
				if (canSha) {
					controls.push(opt2);
				}
				if (!controls.length) {
					return;
				}
				controls.push("cancel2");
				const { control } = (await player
					.chooseControl(controls)
					.set("prompt", `激将：对${get.translation(shu)}选择一项`)
					.set("ai", () => {
						const att = get.attitude(player, shu);
						if (att > 0 && controls.includes(opt2) && game.hasPlayer(t => t !== shu && get.attitude(player, t) < 0)) {
							return opt2;
						}
						if (att < 0 && controls.includes(opt1) && shu.countCards("h", c => !c.storage?.diy_sftx_ren) >= 2) {
							return opt1;
						}
						return "cancel2";
					})
					.forResult()) ?? {};
				event.result = {
					bool: control !== "cancel2",
					targets: [shu],
					cost_data: control,
				};
			},
			async content(event, trigger, player) {
				const shu = trigger.player;
				const opt1 = "1.清除手中所有“仁”，令其交出全部非“仁”手牌";
				if (event.cost_data === opt1) {
					const myRens = player.getCards("h", c => Boolean(c.storage?.diy_sftx_ren || c.hasGaintag("diy_sftx_ren")));
					if (!myRens.length) {
						return;
					}
					for (const c of myRens) {
						if (c.storage) {
							delete c.storage.diy_sftx_ren;
						}
					}
					player.removeGaintag("diy_sftx_ren", myRens);
					game.log(player, `清除了手中全部${myRens.length}张牌上的“仁”标记`);
					const nonRens = shu.getCards("h", c => !c.storage?.diy_sftx_ren && !c.hasGaintag("diy_sftx_ren"));
					if (nonRens.length && shu.isIn()) {
						await shu.give(nonRens, player);
					}
				} else {
					const { bool, targets } = (await player
						.chooseTarget({
							prompt: `激将：为${get.translation(shu)}指定一名无距离限制的【杀】的目标`,
							filterTarget(card, player, target) {
								return target !== shu && shu.canUse({ name: "sha", isCard: true }, target, false);
							},
							forced: true,
							ai(target) {
								return get.effect(target, { name: "sha", isCard: true }, shu, player);
							},
						})
						.forResult()) ?? {};
					if (bool && targets?.length && shu.isIn()) {
						await shu.useCard({
							card: { name: "sha", isCard: true },
							targets: [targets[0]],
							addCount: false,
						});
					}
				}
			},
			ai: {
				threaten: 1.6,
			},
		},

		// ================= 曹操 =================
		diy_dingzhi: {
			audio: "jianxiong",
			forced: true,
			mark: true,
			marktext: "鼎",
			derivation: ["jianxiong"],
			intro: {
				content(storage, player) {
					const tiers = player.storage.diy_dingzhi_tiers ?? { t3: false, t2: false, t1: false };
					const unlocked: string[] = [];
					if (tiers.t3) {
						unlocked.push("3人档：奸雄");
					}
					if (tiers.t2) {
						unlocked.push("2人档：伤害+1");
					}
					if (tiers.t1) {
						unlocked.push("1人档：用牌无次数限制");
					}
					const tierText = unlocked.length ? `<br>已解锁：${unlocked.join("、")}` : "";
					if (!Array.isArray(storage) || !storage.length) {
						return `尚未选择鼎足${tierText}`;
					}
					if (player === game.me) {
						const aliveCount = storage.filter((p: Player) => p.isAlive()).length;
						return `鼎足角色：${get.translation(storage)}（当前存活 ${aliveCount} 名）${tierText}`;
					}
					return `已暗选鼎足${tierText}`;
				},
			},
			mod: {
				cardUsable(card, player) {
					if (player.storage.diy_dingzhi_tiers?.t1) {
						return Infinity;
					}
				},
			},
			async syncTiers(player: Player) {
				const dingzu: Player[] = player.storage.diy_dingzhi ?? [];
				if (!dingzu.length) {
					return;
				}
				if (!player.storage.diy_dingzhi_tiers) {
					player.storage.diy_dingzhi_tiers = { t3: false, t2: false, t1: false };
				}
				const tiers = player.storage.diy_dingzhi_tiers;
				const aliveCount = dingzu.filter(p => p.isAlive()).length;
				if (aliveCount <= 3 && !tiers.t3) {
					tiers.t3 = true;
					await player.addSkills("jianxiong");
					game.log(player, "触发【鼎峙】3人档，永久获得【奸雄】");
				}
				if (aliveCount <= 2 && !tiers.t2) {
					tiers.t2 = true;
					game.log(player, "触发【鼎峙】2人档，本局造成的伤害+1");
				}
				if (aliveCount <= 1 && !tiers.t1) {
					tiers.t1 = true;
					game.log(player, "触发【鼎峙】1人档，本局使用牌无次数限制");
				}
				player.markSkill("diy_dingzhi");
			},
			group: ["diy_dingzhi_start", "diy_dingzhi_die", "diy_dingzhi_targeted", "diy_dingzhi_compare", "diy_dingzhi_damage"],
			subSkill: {
				start: {
					audio: "jianxiong",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					forced: true,
					popup: false,
					filter(event, player) {
						if (event.name === "phase" && game.phaseNumber !== 0) {
							return false;
						}
						if (Array.isArray(player.storage.diy_dingzhi) && player.storage.diy_dingzhi.length > 0) {
							return false;
						}
						return game.countPlayer(p => p !== player && p.isAlive()) >= 2;
					},
					async content(event, trigger, player) {
						const { bool, targets } = (await player
							.chooseTarget({
								prompt: "鼎峙：秘密选择两名其他角色，与你共同称为“鼎足”",
								selectTarget: 2,
								filterTarget: lib.filter.notMe,
								forced: true,
								ai(target) {
									const att = get.attitude(player, target);
									const threat = get.threaten(target);
									return (att < 0 ? 5 : 1) + threat;
								},
							})
							.forResult()) ?? {};
						const picked: Player[] =
							bool && targets?.length === 2
								? targets.slice()
								: game.filterPlayer(p => p !== player && p.isAlive()).slice(0, 2);
						player.storage.diy_dingzhi = [player, ...picked];
						player.storage.diy_dingzhi_tiers = { t3: false, t2: false, t1: false };
						game.log(player, "发动了【鼎峙】，秘密选择了两名“鼎足”角色");
						await lib.skill.diy_dingzhi.syncTiers(player);
					},
				},
				die: {
					audio: "jianxiong",
					trigger: {
						global: "dieAfter",
					},
					forced: true,
					filter(event, player) {
						const dingzu: Player[] = player.storage.diy_dingzhi ?? [];
						return dingzu.includes(event.player);
					},
					async content(event, trigger, player) {
						await lib.skill.diy_dingzhi.syncTiers(player);
					},
				},
				targeted: {
					audio: "jianxiong",
					trigger: {
						target: "useCardToTargeted",
					},
					forced: true,
					filter(event, player) {
						if (event.player === player) {
							return false;
						}
						const dingzu: Player[] = player.storage.diy_dingzhi ?? [];
						return dingzu.includes(event.player);
					},
					async content(event, trigger, player) {
						await player.draw(1);
					},
				},
				compare: {
					audio: "jianxiong",
					trigger: {
						player: "compare",
						target: "compare",
					},
					forced: true,
					filter(event, player) {
						if (event.player === player && event.iwhile) {
							return false;
						}
						const dingzu: Player[] = player.storage.diy_dingzhi ?? [];
						return dingzu.some(p => p.isAlive());
					},
					async content(event, trigger, player) {
						const dingzu: Player[] = player.storage.diy_dingzhi ?? [];
						const x = dingzu.filter(p => p.isAlive()).length;
						if (x <= 0) {
							return;
						}
						if (player === trigger.player) {
							trigger.num1 += x;
						} else {
							trigger.num2 += x;
						}
						game.log(player, `的拼点牌点数+${x}`);
					},
				},
				damage: {
					audio: "jianxiong",
					trigger: {
						source: "damageBegin1",
					},
					forced: true,
					filter(event, player) {
						return Boolean(player.storage.diy_dingzhi_tiers?.t2);
					},
					async content(event, trigger) {
						trigger.num++;
					},
				},
			},
			ai: {
				threaten: 1.9,
			},
		},
		diy_caiji: {
			audio: "jianxiong",
			enable: "phaseUse",
			usable: 1,
			group: ["diy_caiji_clear"],
			filter(event, player) {
				if (!player.hasCards("h")) {
					return false;
				}
				const compared: Player[] = player.storage.diy_caiji_compared ?? [];
				return game.hasPlayer(target => target !== player && player.canCompare(target) && !compared.includes(target));
			},
			filterTarget(card, player, target) {
				const compared: Player[] = player.storage.diy_caiji_compared ?? [];
				return target !== player && player.canCompare(target) && !compared.includes(target);
			},
			async content(event, trigger, player) {
				const target = event.target;
				if (!Array.isArray(player.storage.diy_caiji_compared)) {
					player.storage.diy_caiji_compared = [];
				}
				player.storage.diy_caiji_compared.add(target);
				while (true) {
					if (!player.isIn() || !target.isIn() || !player.canCompare(target)) {
						break;
					}
					const res = await player.chooseToCompare(target).forResult();
					if (!res) {
						break;
					}
					if (res.bool) {
						if (player.isIn() && target.isIn() && player.canUse({ name: "sha", isCard: true }, target, false)) {
							await player.useCard({
								card: { name: "sha", isCard: true },
								targets: [target],
								addCount: false,
							});
						}
						break;
					} else if (!res.tie) {
						let usedSha = false;
						if (target.isIn() && player.isIn() && target.canUse({ name: "sha", isCard: true }, player, false)) {
							const shaRes = await target
								.chooseBool({
									prompt: `猜忌：你拼点赢，是否视为对${get.translation(player)}使用一张【杀】？（若不使用，其摸两张牌且【猜忌】视为未发动过）`,
								})
								.set(
									"ai",
									() =>
										get.attitude(target, player) < 0 &&
										get.effect(player, { name: "sha", isCard: true }, target, target) > 0
								)
								.forResult();
							if (shaRes?.bool) {
								usedSha = true;
								await target.useCard({
									card: { name: "sha", isCard: true },
									targets: [player],
									addCount: false,
								});
							}
						}
						if (!usedSha && player.isIn()) {
							await player.draw(2);
							const stat = player.getStat("skill");
							if (stat && typeof stat.diy_caiji === "number" && stat.diy_caiji > 0) {
								stat.diy_caiji--;
							}
						}
						break;
					} else {
						if (!player.isIn() || !target.isIn() || !player.canCompare(target)) {
							break;
						}
						const againRes = await player
							.chooseBool({
								prompt: `猜忌：拼点均没赢，是否对${get.translation(target)}再次发动【猜忌】？`,
							})
							.set("ai", () => {
								const att = get.attitude(player, target);
								const myCards = player.getCards("h");
								const maxNum = Math.max(...myCards.map((c: Card) => get.number(c) || 0), 0);
								const bonus = (player.storage.diy_dingzhi ?? []).filter((p: Player) => p.isAlive()).length;
								if (att < 0) {
									if (myCards.length <= 1 && maxNum + bonus < 10) {
										return false;
									}
									return maxNum + bonus >= 9 || myCards.length > target.countCards("h");
								}
								return att > 0 && myCards.length >= 2 && target.countCards("h") >= 2 && maxNum + bonus <= 7;
							})
							.forResult();
						if (!againRes?.bool) {
							break;
						}
						player.logSkill("diy_caiji", target);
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
						player.storage.diy_caiji_compared = [];
					},
				},
			},
			ai: {
				order: 7,
				result: {
					target(player, target) {
						const att = get.attitude(player, target);
						const maxNum = Math.max(...player.getCards("h").map((c: Card) => get.number(c) || 0), 0);
						const bonus = (player.storage.diy_dingzhi ?? []).filter((p: Player) => p.isAlive()).length;
						if (att < 0) {
							if (maxNum + bonus >= 10) {
								return get.effect(target, { name: "sha", isCard: true }, player, player) - 1;
							}
							return -0.5;
						}
						if (att > 0 && target.countCards("h") >= 2 && maxNum + bonus <= 7) {
							return 1.5;
						}
						return 0;
					},
				},
				threaten: 1.7,
			},
		},
		diy_chuansi: {
			audio: "hujia",
			zhuSkill: true,
			limited: true,
			skillAnimation: true,
			animationColor: "thunder",
			trigger: {
				player: "dieBefore",
			},
			filter(event, player) {
				if (get.mode() !== "identity" || player.identity !== "zhu") {
					return false;
				}
				return game.hasPlayer(target => target !== player && target.isAlive() && target.group === "wei");
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({
						prompt: "传嗣（主公技/限定技）：选择一名其他魏势力角色托付大业",
						filterTarget(card, player, target) {
							return target !== player && target.isAlive() && target.group === "wei";
						},
						ai(target) {
							if (target.identityShown) {
								if (target.identity === "zhong") {
									return 10;
								}
								if (target.identity === "nei") {
									return 5;
								}
								if (target.identity === "fan") {
									return -10;
								}
							}
							return get.attitude(player, target);
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				const target = event.targets[0];
				if (!target || !target.isAlive()) {
					return;
				}
				if (target.identity === "fan") {
					game.log(target, "实为反贼，", player, "【传嗣】失败，反贼阵营立即获胜！");
					game.showIdentity();
					const me = game.me._trueMe || game.me;
					game.over(me.identity === "fan");
					return;
				}
				if (target.identity === "zhong" || target.identity === "nei") {
					await target.gainMaxHp(1);
					await target.recover(1);
					game.broadcastAll(
						(newZhu, oldZhu) => {
							newZhu.identity = "zhu";
							game.zhu = newZhu;
							newZhu.identityShown = true;
							newZhu.setIdentity("zhu");
							newZhu.isZhu = true;
							oldZhu.identity = "zhong";
							oldZhu.identityShown = true;
							oldZhu.setIdentity("zhong");
							oldZhu.isZhu = false;
						},
						target,
						player
					);
					game.log(target, "继承大统，成为了新的主公！");
				}
			},
			ai: {
				threaten: 1.5,
			},
		},
	},
	translate: {
		diy_sftx_sunquan: "孙权",
		diy_sftx_tongye: "统业",
		diy_sftx_tongye_info:
			"锁定技，游戏开始时，你可以发动一次“制衡”（弃置任意张牌并摸等量张牌）。你的牌被弃置后，将其中一半（向下取整）的牌置于武将牌上，称为“业”。当“业”达到8张时，移出其中一半（向上取整）置入弃牌堆并摸两张牌。",
		diy_sftx_zongheng: "纵横",
		diy_sftx_zongheng_info:
			"你于回合内外的判定阶段、出牌阶段或结束阶段需要使用牌时，你可以先发动一次“制衡”（每阶段限一次），然后选择武将牌上的一张“业”，视为使用此牌并将其移出“业”。",
		diy_sftx_yuhui: "御麾",
		diy_sftx_yuhui_info:
			"主公技，每轮限一次，一名其他吴势力角色的回合开始时，你可以令其将一张牌置入你的“业”，然后其可以发动一次弃牌数不超过3的“制衡”。",
		diy_sftx_liubei: "刘备",
		diy_sftx_renwang: "仁望",
		diy_sftx_renwang_info:
			"每轮开始时，你摸五张牌，然后将手中任意五张牌以任意顺序置于牌堆顶，然后可选择至多X名角色视为对这些角色使用一张【五谷丰登】（X为你的体力上限），以此法获得的牌标记为“仁”。每回合结束时，你获得弃牌堆中所有带有“仁”标记的牌，并移除这些牌上的“仁”标记。",
		diy_sftx_naxian: "纳贤",
		diy_sftx_naxian_info:
			"出牌阶段，你可以选择执行：1.将至多两张手牌标记为“仁”，并令此项本回合失效；2.交给一名其他角色任意张“仁”，你每以此法累计交出两张“仁”回复1点体力，且本轮内以此法获得“仁”的角色造成伤害时，你可以摸一张牌。",
		diy_sftx_jijiang: "激将",
		diy_sftx_jijiang_info:
			"主公技，每轮限一次，一名其他蜀势力角色回合开始时，你可以选择一项：1.清除你手中所有的“仁”标记（须至少清除一张“仁”），令其将手中的全部非“仁”牌交给你；2.令其视为对你指定的一名角色使用一张无距离限制的【杀】。",
		diy_sftx_ren: "仁",
		diy_sftx_caocao: "曹操",
		diy_dingzhi: "鼎峙",
		diy_dingzhi_info:
			"锁定技，游戏开始时，你秘密选择两名其他角色，与你共同称为“鼎足”。当你成为其他“鼎足”角色使用牌的目标后，你摸一张牌。你的拼点牌点数+X（X为场上存活的“鼎足”角色数）。根据场上存活的“鼎足”角色数，你永久获得对应效果（可叠加）：3名，获得【奸雄】；2名，你本局游戏造成的伤害+1；1名，你本局游戏使用牌无次数限制。",
		diy_caiji: "猜忌",
		diy_caiji_info:
			"出牌阶段限一次，你可以与一名本回合未以此法拼点过的其他角色拼点：若你赢，你视为对其使用一张【杀】；若其赢，其可以视为对你使用一张【杀】，若其未如此做，你摸两张牌且此技能视为未发动过；若均没赢，你可以对其再发动一次此技能。",
		diy_chuansi: "传嗣",
		diy_chuansi_info:
			"主公技，限定技，当你进入濒死状态求桃失败即将死亡时，你可以选择一名其他魏势力角色：若其为反贼，游戏立即结束（反贼获胜）；若其为忠臣或内奸，令其加1点体力上限、回复1点体力并成为主公（你正常阵亡，不触发主公阵亡结局）。",
	},
};

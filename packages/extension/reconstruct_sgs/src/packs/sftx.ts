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
	},
	characterTitle: {
		diy_sftx_sunquan: "权御江表",
		diy_sftx_liubei: "昭烈帝",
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
						const { bool, cards } = await player
							.chooseToDiscard({
								prompt: "统业：你可以弃置任意张牌并摸等量的牌",
								position: "he",
								selectCard: [1, Infinity],
								ai(card) {
									return 6 - get.value(card);
								},
							})
							.forResult();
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
							const { bool, links } = await player
								.chooseCardButton({
									prompt: `统业：选择${count}张牌置于武将牌上作为“业”`,
									cards: available,
									selectButton: count,
									forced: true,
									ai(button) {
										return get.value(button.link, player);
									},
								})
								.forResult();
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
							const { bool, links } = await player
								.chooseCardButton({
									prompt: `统业：“业”已达8张，移出${removeNum}张“业”并摸两张牌`,
									cards: exps,
									selectButton: removeNum,
									forced: true,
									ai(button) {
										return 10 - get.value(button.link, player);
									},
								})
								.forResult();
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
				return 8 - get.value(card);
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
						event.result = await player
							.chooseToDiscard({
								prompt: "纵横：你可以先发动一次“制衡”（弃置任意张牌并摸等量张牌）",
								position: "he",
								selectCard: [1, Infinity],
								chooseonly: true,
								ai(card) {
									if (player.countCards("h") <= 1 && player.getExpansions("diy_sftx_tongye").length >= 4) {
										return 0;
									}
									return 5.5 - get.value(card);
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
				order: 7,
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
				const { bool, cards } = await target
					.chooseCard({
						prompt: `御麾：选择一张牌置入${get.translation(player)}的“业”`,
						position: "he",
						selectCard: 1,
						forced: true,
						ai(card) {
							return 6 - get.value(card);
						},
					})
					.forResult();
				if (bool && cards?.length) {
					await player.addToExpansion({
						cards,
						source: target,
						animate: "give",
						gaintag: ["diy_sftx_tongye"],
					});
				}
				if (target.isIn() && target.hasCards("he", card => lib.filter.cardDiscardable(card, target))) {
					const res = await target
						.chooseToDiscard({
							prompt: "御麾：你可以弃置至多3张牌并摸等量的牌",
							position: "he",
							selectCard: [1, 3],
							ai(card) {
								return 6 - get.value(card);
							},
						})
						.forResult();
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
							const { bool, cards } = await player
								.chooseCard({
									prompt: `仁望：选择${putCount}张手牌置于牌堆顶`,
									position: "h",
									selectCard: putCount,
									forced: true,
									ai(card) {
										return 8 - get.value(card);
									},
								})
								.forResult();
							const toPut: Card[] = bool && cards?.length ? cards.slice() : player.getCards("h").slice(0, putCount);
							if (toPut.length) {
								await player.lose({
									cards: toPut,
									position: ui.ordering,
								});
								let ordered = toPut;
								if (toPut.length > 1) {
									const gRes = await player
										.chooseToGuanxing(toPut)
										.set("prompt", "仁望：调整这五张牌置于牌堆顶的顺序（仅上方顺序有效）")
										.set("nobottom", true)
										.forResult();
									if (gRes.bool && gRes.moved?.[0]?.length) {
										ordered = gRes.moved[0];
									}
								}
								for (let i = ordered.length - 1; i >= 0; i--) {
									ui.cardPile.insertBefore(ordered[i], ui.cardPile.firstChild);
								}
								game.updateRoundNumber();
							}
						}
						if (!player.isIn() || player.maxHp <= 0) {
							return;
						}
						const { bool: tBool, targets } = await player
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
							.forResult();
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
					const { control } = await player
						.chooseControl([opt1, opt2])
						.set("prompt", "纳贤：选择一项执行")
						.set("ai", () => {
							const hasFriend = game.hasPlayer(p => p !== player && p.isIn() && get.attitude(player, p) > 0);
							if (hasFriend) {
								return opt2;
							}
							return opt1;
						})
						.forResult();
					if (control) {
						chosen = control;
					}
				}
				if (chosen === opt1 && canOpt1) {
					const { bool, cards } = await player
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
						.forResult();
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
					const { bool, cards, targets } = await player
						.chooseCardTarget({
							prompt: "纳贤：选择任意张“仁”交给一名其他角色",
							position: "h",
							selectCard: [1, Infinity],
							filterCard(card) {
								return Boolean(card.storage?.diy_sftx_ren || card.hasGaintag("diy_sftx_ren"));
							},
							filterTarget: lib.filter.notMe,
							ai1(card) {
								return 8 - get.value(card);
							},
							ai2(target) {
								return get.attitude(player, target);
							},
						})
						.forResult();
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
						const renCount = player.getCards("h", c => Boolean(c.storage?.diy_sftx_ren || c.hasGaintag("diy_sftx_ren"))).length;
						if (renCount > 0 && hasFriend) {
							return 2;
						}
						if (!player.storage.diy_sftx_naxian_opt1_used && player.countCards("h") >= 2 && hasFriend) {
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
				const { control } = await player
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
					.forResult();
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
					const { bool, targets } = await player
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
						.forResult();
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
	},
};

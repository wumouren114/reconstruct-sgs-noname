import { lib, game, ui, get, ai, _status } from "noname";
import type { PackBundle } from "../types.ts";

function getStealableSkills(player: Player, target: Player): string[] {
	return target.getSkills(null, false, false).filter((s: string) => {
		if (player.hasSkill(s)) {
			return false;
		}
		const info = get.info(s);
		if (!info) {
			return false;
		}
		if (
			info.limited ||
			info.forced ||
			info.locked ||
			info.zhuSkill ||
			info.juexingji ||
			info.dutySkill ||
			info.charlotte ||
			info.vanish ||
			info.sub
		) {
			return false;
		}
		return true;
	});
}

function getEnabledEquipSlots(player: Player): number[] {
	const res: number[] = [];
	for (let i = 1; i <= 5; i++) {
		if (!player.isDisabled(i)) {
			res.push(i);
		}
	}
	return res;
}

function getDisabledEquipSlots(player: Player): number[] {
	const res: number[] = [];
	for (let i = 1; i <= 5; i++) {
		if (player.isDisabled(i)) {
			res.push(i);
		}
	}
	return res;
}

export const wzljPack: PackBundle = {
	sortKey: "reconstruct_sgs_wzlj",
	sortName: "五子良将",
	character: {
		diy_wzlj_zhanghe: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_qiaobian", "diy_zhouxuan", "diy_congjun"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_zhanghe.webp",
		},
		diy_wzlj_zhangliao: {
			sex: "male",
			group: "wei",
			hp: 4,
			skills: ["diy_tuxi", "diy_zhenjin"],
			img: "extension/reconstruct_sgs/image/character/diy_wzlj_zhangliao.webp",
		},
	},
	characterTitle: {
		diy_wzlj_zhanghe: "壮侯",
		diy_wzlj_zhangliao: "威震逍遥",
	},
	skill: {
		diy_qiaobian: {
			audio: "qiaobian",
			forced: true,
			group: ["diy_qiaobian_recover", "diy_qiaobian_draw"],
			subSkill: {
				recover: {
					audio: "qiaobian",
					trigger: {
						player: "damageEnd",
						global: "roundStart",
					},
					forced: true,
					filter(event, player) {
						const lostOriginal: string[] = [];
						if (player.storage.diy_qiaobian_draw_lost) {
							lostOriginal.push("diy_qiaobian_draw");
						}
						for (const s of ["diy_zhouxuan", "diy_congjun"]) {
							if (!player.hasSkill(s)) {
								lostOriginal.push(s);
							}
						}
						const canRestore = player.isLinked() || player.isTurnedOver();
						return lostOriginal.length > 0 || canRestore;
					},
					async content(event, trigger, player) {
						const lostOriginal: string[] = [];
						if (player.storage.diy_qiaobian_draw_lost) {
							lostOriginal.push("diy_qiaobian_draw");
						}
						for (const s of ["diy_zhouxuan", "diy_congjun"]) {
							if (!player.hasSkill(s)) {
								lostOriginal.push(s);
							}
						}
						const canRestore = player.isLinked() || player.isTurnedOver();
						const controls: string[] = [];
						const optSkill = "恢复一个已失去的技能";
						const optReset = "复原武将牌";
						if (lostOriginal.length > 0) {
							controls.push(optSkill);
						}
						if (canRestore) {
							controls.push(optReset);
						}
						if (!controls.length) {
							return;
						}
						let chosen = controls[0];
						if (controls.length > 1) {
							const { control } = (await player
								.chooseControl(controls)
								.set("prompt", "巧变：选择一项执行")
								.set("ai", () => {
									if (player.isTurnedOver()) {
										return optReset;
									}
									return optSkill;
								})
								.forResult()) ?? {};
							if (control) {
								chosen = control;
							}
						}
						if (chosen === optSkill && lostOriginal.length > 0) {
							let picked = lostOriginal[0];
							if (lostOriginal.length > 1) {
								const { control } = (await player
									.chooseControl(lostOriginal)
									.set("prompt", "巧变：选择恢复一个已失去的技能")
									.set("ai", () => {
										if (lostOriginal.includes("diy_qiaobian_draw")) {
											return "diy_qiaobian_draw";
										}
										if (lostOriginal.includes("diy_zhouxuan")) {
											return "diy_zhouxuan";
										}
										return lostOriginal[0];
									})
									.forResult()) ?? {};
								if (control) {
									picked = control;
								}
							}
							if (picked === "diy_qiaobian_draw") {
								player.storage.diy_qiaobian_draw_lost = false;
								game.log(player, "恢复了【巧变②（增减技能摸牌）】");
								await player.draw(1);
							} else {
								await player.addSkills([picked]);
							}
						} else if (chosen === optReset) {
							if (player.isLinked()) {
								await player.link(false);
							}
							if (player.isTurnedOver()) {
								await player.turnOver(false);
							}
						}
					},
				},
				draw: {
					audio: "qiaobian",
					trigger: {
						player: "changeSkillsAfter",
					},
					forced: true,
					filter(event, player) {
						if (!_status.gameStarted || player.storage.diy_qiaobian_draw_lost) {
							return false;
						}
						const added = (event.addSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						const removed = (event.removeSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						return added.length + removed.length > 0;
					},
					async content(event, trigger, player) {
						const added = (trigger.addSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						const removed = (trigger.removeSkill ?? []).filter((s: string) => !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
						const num = added.length + removed.length;
						if (num > 0) {
							await player.draw(num);
						}
					},
				},
			},
			ai: {
				threaten: 1.8,
			},
		},
		diy_zhouxuan: {
			audio: "qiaobian",
			enable: ["chooseToUse"],
			mod: {
				targetInRange(card) {
					if (card?.diy_zhouxuan_card || get.event().skill === "diy_zhouxuan" || get.event().skill === "diy_zhouxuan_backup") {
						return true;
					}
				},
				cardUsable(card) {
					if (card?.diy_zhouxuan_card || get.event().skill === "diy_zhouxuan" || get.event().skill === "diy_zhouxuan_backup") {
						return Infinity;
					}
				},
			},
			filter(event, player) {
				// 检查是否存在至少 1 个可失去的技能（严禁包含巧变① diy_qiaobian）
				const removable = player
					.getSkills(null, false, false)
					.filter((s: string) => s !== "diy_qiaobian" && !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
				if (!player.storage.diy_qiaobian_draw_lost) {
					removable.push("diy_qiaobian_draw");
				}
				if (!removable.length) {
					return false;
				}
				const used: string[] = player.storage.diy_zhouxuan_used ?? [];
				const cardNames = lib.inpile.filter((name: string) => {
					const t = get.type(name);
					if (t !== "basic" && t !== "trick") {
						return false;
					}
					return name === "wuxie" || !used.includes(name);
				});
				return cardNames.some((name: string) => event.filterCard({ name, isCard: true, diy_zhouxuan_card: true }, player, event));
			},
			chooseButton: {
				dialog(event, player) {
					const used: string[] = player.storage.diy_zhouxuan_used ?? [];
					const list: [string, string, string][] = [];
					for (const name of lib.inpile) {
						const t = get.type(name);
						if (t !== "basic" && t !== "trick") {
							continue;
						}
						if (name !== "wuxie" && used.includes(name)) {
							continue;
						}
						if (event.filterCard({ name, isCard: true, diy_zhouxuan_card: true }, player, event)) {
							list.push([t, "", name]);
						}
					}
					return ui.create.dialog("周旋：选择视为使用的基本牌或普通锦囊牌", [list, "vcard"]);
				},
				check(button) {
					const player = get.player();
					const name: string = button.link[2];
					const hasStolen = Boolean(player.storage.diy_congjun_locked);
					const hasCongjun = player.hasSkill("diy_congjun");
					const hasFuel = hasStolen || hasCongjun;
					if (!hasFuel && name !== "tao" && name !== "jiu" && name !== "wuxie") {
						return 0;
					}
					const base = player.getUseValue({ name, isCard: true, diy_zhouxuan_card: true });
					if (base <= 0) {
						return 0;
					}
					// 持有偷来的技能时（烧掉可触发巧变②摸1牌并解锁从军），积极印强力不可抵消牌打爆发
					let bonus = 0;
					if (hasStolen) {
						if (["wuzhong", "shunshou", "guohe", "juedou", "sha", "nanman", "wanjian"].includes(name)) {
							bonus += 5;
						}
					}
					// 敌方残血（1血）时，不可抵消【杀】/【决斗】高优先级斩杀
					if ((name === "sha" || name === "juedou") && game.hasPlayer(p => get.attitude(player, p) < 0 && p.hp <= 1)) {
						bonus += 6;
					}
					return base + bonus;
				},
				backup(links) {
					const cardName: string = links[0][2];
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: cardName, isCard: true, diy_zhouxuan_card: true },
						async precontent(event, trigger, player) {
							const removable = player
								.getSkills(null, false, false)
								.filter((s: string) => s !== "diy_qiaobian" && !lib.skill[s]?.charlotte && !lib.skill[s]?.sub);
							if (!player.storage.diy_qiaobian_draw_lost) {
								removable.push("diy_qiaobian_draw");
							}
							if (!removable.length) {
								return;
							}
							const stolenSkill: string | undefined = player.storage.diy_congjun_locked?.skill;
							const res = await player
								.chooseControl(removable)
								.set("prompt", `周旋：选择失去一个技能，视为使用【${get.translation(cardName)}】`)
								.set("ai", () => {
									// AI 优先烧偷来的技能或从军，绝不随意烧巧变②
									if (stolenSkill && removable.includes(stolenSkill)) {
										return stolenSkill;
									}
									if (removable.includes("diy_congjun")) {
										return "diy_congjun";
									}
									if (removable.includes("diy_zhouxuan")) {
										return "diy_zhouxuan";
									}
									return removable[0];
								})
								.forResult();
							const chosen = res?.control || removable[0];
							if (chosen === "diy_qiaobian_draw") {
								// 失去【巧变】②自身时，先按失去技能摸 1 牌再失效
								await player.draw(1);
								player.storage.diy_qiaobian_draw_lost = true;
								game.log(player, "失去了【巧变②（增减技能摸牌）】");
							} else {
								await player.removeSkills([chosen]);
							}
						},
						onuse(result, player) {
							if (cardName !== "wuxie") {
								if (!Array.isArray(player.storage.diy_zhouxuan_used)) {
									player.storage.diy_zhouxuan_used = [];
								}
								player.storage.diy_zhouxuan_used.add(cardName);
							}
						},
					};
				},
				prompt(links) {
					return `周旋：失去一个技能，无距离次数限制且不可抵消地视为使用【${get.translation(links[0][2])}】`;
				},
			},
			group: ["diy_zhouxuan_uncounterable", "diy_zhouxuan_clear"],
			subSkill: {
				uncounterable: {
					trigger: {
						player: "useCard",
					},
					forced: true,
					popup: false,
					filter(event) {
						return Boolean(event.card?.diy_zhouxuan_card || event.skill === "diy_zhouxuan_backup");
					},
					async content(event, trigger) {
						if (trigger.card.name === "sha") {
							trigger.directHit.addArray(game.players);
						} else if (get.type(trigger.card) === "trick") {
							trigger.nowuxie = true;
						}
					},
				},
				clear: {
					trigger: {
						global: "phaseAfter",
					},
					silent: true,
					async content(event, trigger, player) {
						player.storage.diy_zhouxuan_used = [];
					},
				},
			},
			ai: {
				order: 7,
				save: true,
				respondShan: true,
				threaten: 1.9,
			},
		},
		diy_congjun: {
			audio: "qiaobian",
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				if (player.storage.diy_congjun_locked) {
					return false;
				}
				if (event.player === player || !event.player.isIn()) {
					return false;
				}
				if (!player.hasCards("he", c => lib.filter.cardDiscardable(c, player))) {
					return false;
				}
				const origSkills: string[] = lib.character[event.player.name]?.skills ?? [];
				return origSkills.some(s => {
					const info = lib.skill[s];
					return Boolean(info && info.enable !== "phaseUse" && !player.hasSkill(s));
				});
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseToDiscard({
						prompt: `从军：你可以弃置一张牌，获得${get.translation(trigger.player)}武将牌上一个非出牌阶段专属技能`,
						position: "he",
						selectCard: 1,
						chooseonly: true,
						ai(card) {
							return 6 - get.value(card);
						},
					})
					.forResult();
			},
			logTarget: "player",
			async content(event, trigger, player) {
				const target = trigger.player;
				await player.discard({
					cards: event.cards,
					discarder: player,
				});
				const origSkills: string[] = lib.character[target.name]?.skills ?? [];
				const candidates = origSkills.filter(s => {
					const info = lib.skill[s];
					return Boolean(info && info.enable !== "phaseUse" && !player.hasSkill(s));
				});
				if (!candidates.length) {
					return;
				}
				let stolen = candidates[0];
				if (candidates.length > 1) {
					const res = await player
						.chooseControl(candidates)
						.set("prompt", `从军：选择获得${get.translation(target)}的一个技能`)
						.set("ai", () => {
							const useful = candidates.find(s => !lib.skill[s]?.limited && !lib.skill[s]?.juexingji && !lib.skill[s]?.zhuSkill);
							return useful || candidates[0];
						})
						.forResult();
					if (res?.control) {
						stolen = res.control;
					}
				}
				const info = lib.skill[stolen];
				player.storage.diy_congjun_locked = {
					skill: stolen,
					source: target,
				};
				if (info && (info.juexingji || info.limited || info.zhuSkill)) {
					player.storage.diy_congjun_blocked = stolen;
					player.addSkill("diy_congjun_blocker");
				}
				await player.addSkills([stolen]);
			},
			group: ["diy_congjun_unlock", "diy_congjun_phaseEnd"],
			subSkill: {
				blocker: {
					charlotte: true,
					skillBlocker(skill, player) {
						return skill === player.storage.diy_congjun_blocked;
					},
				},
				unlock: {
					trigger: {
						player: "changeSkillsAfter",
					},
					silent: true,
					filter(event, player) {
						const locked = player.storage.diy_congjun_locked;
						return Boolean(locked && (event.removeSkill ?? []).includes(locked.skill));
					},
					async content(event, trigger, player) {
						delete player.storage.diy_congjun_locked;
						delete player.storage.diy_congjun_blocked;
						player.removeSkill("diy_congjun_blocker");
					},
				},
				phaseEnd: {
					trigger: {
						global: "phaseEnd",
					},
					silent: true,
					filter(event, player) {
						const locked = player.storage.diy_congjun_locked;
						return Boolean(locked && locked.source === event.player && locked.source.isIn() && player.hasSkill(locked.skill));
					},
					async content(event, trigger, player) {
						const locked = player.storage.diy_congjun_locked;
						if (!locked || !locked.source?.isIn() || !player.hasSkill(locked.skill)) {
							return;
						}
						const res = await locked.source
							.chooseBool({
								prompt: `从军：是否令${get.translation(player)}失去【${get.translation(locked.skill)}】？`,
							})
							.set("ai", () => get.attitude(locked.source, player) < 0)
							.forResult();
						if (res?.bool) {
							await player.removeSkills([locked.skill]);
						}
					},
				},
			},
			ai: {
				threaten: 1.7,
			},
		},
		// ================= 张辽 =================
		diy_tuxi: {
			audio: "retuxi",
			enable: "phaseUse",
			filter(event, player) {
				if (player.storage.diy_tuxi_locked) {
					return false;
				}
				if (!getEnabledEquipSlots(player).length) {
					return false;
				}
				const used: Player[] = player.storage.diy_tuxi_targets ?? [];
				return game.hasPlayer(
					t => t !== player && !used.includes(t) && (t.countCards("he") > 0 || getStealableSkills(player, t).length > 0)
				);
			},
			filterTarget(card, player, target) {
				const used: Player[] = player.storage.diy_tuxi_targets ?? [];
				return (
					target !== player &&
					!used.includes(target) &&
					(target.countCards("he") > 0 || getStealableSkills(player, target).length > 0)
				);
			},
			async content(event, trigger, player) {
				const target: Player = event.target;
				const enabled = getEnabledEquipSlots(player);
				if (!enabled.length) {
					return;
				}
				const slotControls = enabled.map(i => `equip${i}`);
				let chosenSlot = slotControls[0];
				if (slotControls.length > 1) {
					const { control } =
						(await player
							.chooseControl(slotControls)
							.set("prompt", "突袭：选择废除一个装备栏")
							.set("ai", () => {
								// 优先废除空置的防御马(equip3)/宝物(equip5)/进攻马(equip4)，尽量保留已有装备的槽位与武器栏(equip1)
								const order = ["equip3", "equip5", "equip4", "equip2", "equip1"];
								for (const s of order) {
									if (slotControls.includes(s) && player.hasEmptySlot(s)) {
										return s;
									}
								}
								for (const s of order) {
									if (slotControls.includes(s)) {
										return s;
									}
								}
								return slotControls[0];
							})
							.forResult()) ?? {};
					if (control && slotControls.includes(control)) {
						chosenSlot = control;
					}
				}
				await player.disableEquip(Number(chosenSlot.replace("equip", "")));

				if (!Array.isArray(player.storage.diy_tuxi_targets)) {
					player.storage.diy_tuxi_targets = [];
				}
				player.storage.diy_tuxi_targets.add(target);

				if (target.isIn() && target.countCards("he") > 0) {
					await player.gainPlayerCard(target, "he", true);
				}

				if (target.isIn() && player.isIn()) {
					const stealable = getStealableSkills(player, target);
					if (stealable.length > 0) {
						let stolenSkill = stealable[0];
						if (stealable.length > 1) {
							const { control } =
								(await player
									.chooseControl(stealable)
									.set("prompt", `突袭：选择获得${get.translation(target)}武将牌上的一个技能`)
									.set("ai", () => stealable[0])
									.forResult()) ?? {};
							if (control && stealable.includes(control)) {
								stolenSkill = control;
							}
						}
						player.storage.diy_tuxi_stolen = { target, skill: stolenSkill };
						await target.removeSkills([stolenSkill]);
						await player.addSkills([stolenSkill]);
					}
				}
				player.storage.diy_tuxi_locked = true;
			},
			group: ["diy_tuxi_unlock", "diy_tuxi_clear"],
			subSkill: {
				unlock: {
					trigger: {
						source: "damageSource",
						player: ["phaseAfter", "dieAfter"],
					},
					forced: true,
					silent: true,
					filter(event, player) {
						return Boolean(player.storage.diy_tuxi_locked || player.storage.diy_tuxi_stolen);
					},
					async content(event, trigger, player) {
						delete player.storage.diy_tuxi_locked;
						const stolen = player.storage.diy_tuxi_stolen;
						if (stolen) {
							delete player.storage.diy_tuxi_stolen;
							const { target, skill } = stolen;
							if (player.hasSkill(skill)) {
								await player.removeSkills([skill]);
							}
							if (target?.isIn() && !target.hasSkill(skill)) {
								await target.addSkills([skill]);
							}
						}
					},
				},
				clear: {
					trigger: {
						player: ["phaseBegin", "phaseAfter"],
					},
					silent: true,
					async content(event, trigger, player) {
						delete player.storage.diy_tuxi_targets;
					},
				},
			},
			ai: {
				order: 7.5,
				result: {
					target(player, target) {
						if (get.attitude(player, target) >= 0) {
							return 0;
						}
						const enabled = getEnabledEquipSlots(player);
						// 若只剩武器栏且装备区有武器，谨慎保留
						if (enabled.length === 1 && enabled[0] === 1 && player.getEquips(1).length > 0 && target.countCards("he") === 0) {
							return 0;
						}
						const stealable = getStealableSkills(player, target).length;
						return -2 - stealable * 1.2 - (target.countCards("he") > 0 ? 1 : 0);
					},
				},
				threaten: 1.9,
			},
		},
		diy_zhenjin: {
			audio: "zhenjin",
			locked: true,
			marktext: "震",
			intro: {
				name: "震津",
				content: "mark",
			},
			mod: {
				cardUsable(card) {
					if (
						card?.hasGaintag?.("diy_zhenjin_nolimit") ||
						(Array.isArray(card?.cards) && card.cards.some((c: Card) => c.hasGaintag?.("diy_zhenjin_nolimit")))
					) {
						return Infinity;
					}
				},
			},
			group: ["diy_zhenjin_deal", "diy_zhenjin_extraUse", "diy_zhenjin_damaged"],
			subSkill: {
				deal: {
					audio: "zhenjin",
					trigger: {
						source: "damageSource",
					},
					forced: true,
					async content(event, trigger, player) {
						player.addMark("diy_zhenjin", 1);
						const m = player.countMark("diy_zhenjin");
						// 震津 >= 10：永久切换至逍遥津策马冲阵二阶立绘（本局保持）
						if (m >= 10 && !player.storage.diy_zhangliao_mounted) {
							player.storage.diy_zhangliao_mounted = true;
							game.log(player, "威震逍遥津，策马冲阵！");
							const mountedImg = "extension/reconstruct_sgs/image/character/diy_wzlj_zhangliao_mounted.webp";
							game.broadcastAll(
								(p, img) => {
									try {
										if (p.name === "diy_wzlj_zhangliao" && p.node?.avatar) {
											p.smoothAvatar?.(false);
											p.node.avatar.setBackgroundImage(img);
										} else if (p.name2 === "diy_wzlj_zhangliao" && p.node?.avatar2) {
											p.smoothAvatar?.(true);
											p.node.avatar2.setBackgroundImage(img);
										}
									} catch {}
								},
								player,
								mountedImg
							);
						}
						// 2 的倍数：恢复一个已废除的装备栏
						if (m > 0 && m % 2 === 0) {
							const disabled = getDisabledEquipSlots(player);
							if (disabled.length > 0) {
								const controls = disabled.map(i => `equip${i}`);
								let chosen = controls[0];
								if (controls.length > 1) {
									const { control } =
										(await player
											.chooseControl(controls)
											.set("prompt", "震津：选择恢复一个已废除的装备栏")
											.set("ai", () => {
												const order = ["equip1", "equip2", "equip4", "equip5", "equip3"];
												for (const s of order) {
													if (controls.includes(s)) {
														return s;
													}
												}
												return controls[0];
											})
											.forResult()) ?? {};
									if (control && controls.includes(control)) {
										chosen = control;
									}
								}
								await player.enableEquip(Number(chosen.replace("equip", "")));
							}
						}
						// 3 的倍数：下张伤害牌额外结算一次
						if (m > 0 && m % 3 === 0) {
							player.storage.diy_zhenjin_extra = (player.storage.diy_zhenjin_extra || 0) + 1;
							game.log(player, "的下一张伤害牌将额外结算一次");
						}
					},
				},
				extraUse: {
					audio: "zhenjin",
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter(event, player) {
						return Boolean(get.tag(event.card, "damage") > 0 && (player.storage.diy_zhenjin_extra || 0) > 0);
					},
					async content(event, trigger, player) {
						player.storage.diy_zhenjin_extra--;
						trigger.effectCount = (trigger.effectCount || 1) + 1;
						game.log(player, "的【震津】令", trigger.card, "额外结算一次");
					},
				},
				damaged: {
					audio: "zhenjin",
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					filter(event, player) {
						return player.countMark("diy_zhenjin") > 0;
					},
					async content(event, trigger, player) {
						player.removeMark("diy_zhenjin", 1);
						const drawRes = (await player.draw(1).forResult()) ?? {};
						const drawn: Card[] = Array.isArray(drawRes) ? drawRes : (drawRes.cards ?? []);
						const inHand = drawn.filter(c => player.getCards("h").includes(c));
						if (inHand.length) {
							player.addGaintag(inHand, "diy_zhenjin_nolimit");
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
		diy_wzlj_zhanghe: "张郃",
		diy_wzlj_zhangliao: "张辽",
		diy_tuxi: "突袭",
		diy_tuxi_info:
			"出牌阶段，你可以废除一个装备栏，获得一名本回合未以此法选择过的其他角色的一张牌和武将牌上的一个技能（限定技、锁定技、主公技、觉醒技除外），其失去此技能且你的【突袭】失效，直至你回合结束或你下一次造成伤害后。",
		diy_zhenjin: "震津",
		diy_zhenjin_deal: "震津",
		diy_zhenjin_extraUse: "震津",
		diy_zhenjin_damaged: "震津",
		diy_zhenjin_nolimit: "震津不计次",
		diy_zhenjin_info:
			"锁定技，你本局游戏每次造成伤害后，获得一个“震津”标记。当标记数达到2的倍数时，恢复一个装备栏；达到3的倍数时，你使用的下一张伤害牌额外结算一次。你受到伤害后，若你有“震津”标记，移去一个标记并摸一张牌，此牌不计入使用次数。",
		diy_qiaobian: "巧变",
		diy_qiaobian_draw: "巧变②（增减技能摸牌）",
		diy_qiaobian_info:
			"锁定技，①你受到伤害或每轮开始时，你可以恢复武将牌上一个已失去的技能或复原武将牌，此选项不会因“周旋”的影响而失去。②你失去或获得技能时，你摸一张牌。",
		diy_zhouxuan: "周旋",
		diy_zhouxuan_info:
			"你需要使用牌时，你可以失去一个技能，视为使用一张基本牌或普通锦囊牌，此牌无距离次数限制且不能被抵消。（每种牌名每回合限一次，【无懈可击】除外）",
		diy_congjun: "从军",
		diy_congjun_info:
			"一名角色的回合开始时，你可以弃置一张牌，获得其武将牌上一个非出牌阶段专属的技能，若如此做，“从军”失效至你失去该技能，本回合结束时，其可令你失去此技能。（若获得觉醒技、限定技、主公技，你无法使用该技能）",
	},
};

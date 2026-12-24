import { lib, game, ui, get, ai, _status } from "noname";

export const type = "extension";

export default function (): importExtensionConfig {
	return {
		name: "diy_sandbox",
		editable: false,
		connect: false,
		content: function (config, pack) {},
		precontent: function () {},
		config: {},
		help: {},
		package: {
			character: {
				character: {
					diy_sandbox_tester: {
						sex: "male",
						group: "qun",
						hp: 4,
						skills: ["diy_sandbox_huichun"],
					},
				},
				translate: {
					diy_sandbox_tester: "试炼校尉",
				},
			},
			card: {
				card: {},
				translate: {},
				list: [],
			},
			skill: {
				skill: {
					diy_sandbox_huichun: {
						enable: "phaseUse",
						usable: 1,
						prompt: "摸一张牌并回复1点体力",
						async content(event, trigger, player) {
							await player.draw(1);
							if (player.isDamaged()) {
								await player.recover(1);
							}
						},
						ai: {
							order: 8,
							result: {
								player(player) {
									return player.isDamaged() ? 2.5 : 1;
								},
							},
							threaten: 1.5,
						},
					},
				},
				translate: {
					diy_sandbox_huichun: "回春",
					diy_sandbox_huichun_info: "出牌阶段限一次，你可以摸一张牌并回复1点体力。",
				},
			},
			intro: "三国杀 DIY 造将端到端冒烟验证扩展",
			author: "DIY Sandbox",
			diskURL: "",
			forumURL: "",
			version: "1.0",
		},
		files: { character: [], card: [], skill: [], audio: [] },
	};
}

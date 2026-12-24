export interface PackBundle {
	sortKey: string;
	sortName: string;
	character: Record<string, any>;
	characterTitle: Record<string, string>;
	skill: Record<string, any>;
	card?: Record<string, any>;
	translate: Record<string, string>;
}

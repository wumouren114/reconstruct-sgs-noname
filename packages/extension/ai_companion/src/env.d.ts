declare module "noname" {
	export const lib: any;
	export const game: any;
	export const ui: any;
	export const get: any;
	export const ai: any;
	export const _status: any;
}

declare global {
	interface Array<T> {
		add(item: T): this;
		addArray(items: T[]): this;
		remove(item: T): this;
	}

	type Card = any;
	type Player = any;
	type importExtensionConfig = Record<string, any>;
}

export {};

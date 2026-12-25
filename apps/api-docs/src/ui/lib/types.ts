import type { FragmentPackage, FragmentExport } from '@graindoc/crawler';
import type { PackageId, Reference, SymbolSummary, Symbol as ApiSymbol } from '@graindoc/model';
import type { storedTypeView } from '@graindoc/npm/store';
import type { getMembers, getPreviewRows } from '../../members';
import type { selection } from './address';

export type Query = Record<string, string | string[] | undefined>;
export type Selection = ReturnType<typeof selection>;
export type PackageKey = Pick<PackageId, 'name' | 'version'> & { ecosystem?: string };
export interface PackageItem extends PackageKey {
	description: string;
	weekly?: number | null;
	trend?: number[];
	end?: string;
}
export type LibrarySection = 'saved' | 'recent';
export interface Details {
	description?: string;
	license?: string;
	homepage?: string;
	repository?: string;
	dependencies?: string[];
}
export interface Dependency {
	from: PackageId;
	to: PackageId;
	alias: string;
}
export type MemberSummary = Awaited<ReturnType<typeof getMembers>>[number];
export interface Article {
	declaration: ApiSymbol;
	members: MemberSummary[];
}
export type PreviewRow = NonNullable<Awaited<ReturnType<typeof getPreviewRows>>[number]>;
export interface PackageView extends FragmentPackage {
	memberSummaries?: ReadonlyMap<string, MemberSummary>;
	previewRows(ids: string[]): ReturnType<typeof getPreviewRows>;
}
export interface Release {
	retryImport?(): Promise<void>;
	typeView?(id: string, mode: 'expand' | 'simplify', depth: number): ReturnType<typeof storedTypeView>;
	view: PackageView;
	graph: { dependencies?: Dependency[] };
	id: PackageId;
}
export type HrefFor = (reference?: Reference, summary?: SymbolSummary) => string | undefined;
export type RouteHref = (entry: FragmentExport) => string | undefined;
export type ReferenceProps = { view: PackageView; hrefFor: HrefFor };
export type NavigationRow = { label: string; href: string; kind?: string; active?: 'page' | 'location' };
export interface Token {
	text: string;
	color?: string;
	fontStyle?: number;
}
export interface PreviewInline {
	text: string;
	href?: string;
	bold?: boolean;
	italic?: boolean;
	code?: boolean;
	strike?: boolean;
}
export interface PreviewMember {
	name: string;
	named: boolean;
	kind: string;
	href?: string;
	tokens: Token[];
}
export interface PreviewData extends PackageKey {
	pkg: string;
	tokens: Token[];
	summary: PreviewInline[];
	kind: string;
	members: PreviewMember[];
	memberCount: number;
}

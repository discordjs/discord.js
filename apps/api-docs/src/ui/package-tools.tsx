import type { EntryPoint } from '@graindoc/model';
import { useRouter } from '@tanstack/react-router';
import { ArrowUpRight, BookOpen, GitBranch, Scale, SquareArrowOutUpRight } from 'lucide-react';
import { DocsLink } from './docs-link';
import { EntryPicker } from './entry-picker';
import { address, packageHref } from './lib/address';
import type { PackageKey, Details } from './lib/types';
import { SavePackage, Remember } from './library';
import { PackageMark } from './package-mark';
import { VersionPicker } from './version-picker';

interface PackageTitleProps {
	id: PackageKey;
}

export function PackageTitle({ id }: PackageTitleProps) {
	const router = useRouter();

	function selectVersion(version: string) {
		const target = address(id.name, version || 'latest');
		if (!target) return;
		return router.navigate({ href: packageHref(target), viewTransition: false });
	}

	return (
		<div className="package-title">
			<PackageMark name={id.name} ecosystem={id.ecosystem} />
			<div className="package-identity">
				<h1>
					<DocsLink href={packageHref(id)}>
						{id.name.startsWith('@') ? (
							<>
								<span className="scope">{id.name.split('/')[0]}/</span>
								{id.name.split('/')[1]}
							</>
						) : (
							id.name
						)}
					</DocsLink>
				</h1>
				<VersionPicker version={id.version} selectAction={selectVersion} />
			</div>
		</div>
	);
}

export function PackageHeading({
	id,
	details,
	points,
	entryPoint,
	children,
}: {
	id: PackageKey;
	details: Details;
	points?: EntryPoint[];
	entryPoint?: EntryPoint;
	children?: React.ReactNode;
}) {
	const item = { ...id, description: details.description ?? '' };
	return (
		<header className="package-heading">
			<Remember item={item} />
			<PackageTitle id={id} />
			<div className="package-actions">
				<PackageActions {...{ id, details, points, entryPoint }} />
			</div>
			{children}
		</header>
	);
}

export function PackageActions({
	id,
	details,
	points,
	entryPoint,
}: {
	id: PackageKey;
	details: Details;
	points?: EntryPoint[];
	entryPoint?: EntryPoint;
}) {
	const item = { ...id, description: details.description ?? '' };
	return (
		<>
			{points && (points.length > 1 || entryPoint) && (
				<EntryPicker points={points} current={entryPoint} hrefFor={(point) => packageHref(id, { entryPoint: point })} />
			)}
			<DocsLink
				className="npm-link"
				href={'https://www.npmjs.com/package/' + id.name + '/v/' + id.version}
				target="_blank"
				rel="noreferrer"
			>
				npm <ArrowUpRight aria-hidden="true" />
			</DocsLink>
			<SavePackage item={item} />
		</>
	);
}

export function PackageLinks({ details, types }: { details: Details; types?: PackageKey }) {
	return (
		<section className="package-links">
			<h2 className="rail-title">Package details</h2>
			{details.license && (
				<div>
					<Scale />
					{details.license}
				</div>
			)}
			{details.homepage && (
				<DocsLink href={details.homepage} rel="noreferrer" target="_blank">
					<BookOpen />
					Homepage
					<ArrowUpRight />
				</DocsLink>
			)}
			{details.repository && (
				<DocsLink href={details.repository} rel="noreferrer" target="_blank">
					<GitBranch />
					Repository
					<ArrowUpRight />
				</DocsLink>
			)}
			{types && (
				<DocsLink href={packageHref(types)}>
					<SquareArrowOutUpRight />
					{types.name}@{types.version}
					<ArrowUpRight />
				</DocsLink>
			)}
			{!details.license && !details.homepage && !details.repository && !types && (
				<div>
					<BookOpen />
					Package metadata
				</div>
			)}
		</section>
	);
}

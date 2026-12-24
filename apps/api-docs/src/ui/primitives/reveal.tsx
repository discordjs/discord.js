import { Suspense, ViewTransition, type ReactNode } from 'react';

interface RevealProps {
	fallback: ReactNode;
	children: ReactNode;
}

export function Reveal({ fallback, children }: RevealProps) {
	return (
		<Suspense
			fallback={
				<ViewTransition default="none" exit="fallback-out">
					{fallback}
				</ViewTransition>
			}
		>
			<ViewTransition default="none" enter="content-in">
				{children}
			</ViewTransition>
		</Suspense>
	);
}

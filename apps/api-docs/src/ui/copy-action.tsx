import { Check, Copy, Link2 } from 'lucide-react';
import { useCopy } from './hooks/use-copy';
import { Button } from './primitives/button';

export function CopyAction({ text, label }: { text?: string; label: string }) {
	const { copied, failed, copyAction } = useCopy(1800);
	const state = copied ? 'Copied' : failed ? 'Copy failed' : '';
	const Icon = state === 'Copied' ? Check : text ? Copy : Link2;
	return (
		<Button
			type="button"
			className="copy-action"
			variant={text ? 'ghost' : 'outline'}
			size="sm"
			onClick={() => void copyAction(text ?? location.href)}
			aria-label={state || label}
			title={state || label}
		>
			<Icon aria-hidden="true" />
			<span aria-live="polite">{state || label}</span>
		</Button>
	);
}

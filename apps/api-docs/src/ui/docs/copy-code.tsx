import { Check, Clipboard } from 'lucide-react';
import { useCopy } from '../hooks/use-copy';

export function CopyCode({ text }: { text: string }) {
	const { copied, failed, copyAction } = useCopy(2400);
	return (
		<>
			<button type="button" className="copy-button" onClick={() => void copyAction(text)}>
				{copied ? <Check aria-hidden="true" /> : <Clipboard aria-hidden="true" />}
				<span>{copied ? 'Copied' : failed ? 'Try again' : 'Copy'}</span>
			</button>
			<span className="visually-hidden" role="status">
				{copied ? 'Code copied to clipboard.' : failed ? 'Could not copy the code.' : ''}
			</span>
		</>
	);
}

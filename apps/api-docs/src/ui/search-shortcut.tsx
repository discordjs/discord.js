import { useEffect, useState } from 'react';
import { Kbd } from './primitives/kbd';

export function SearchShortcut() {
	const [modifier, setModifier] = useState('Ctrl');
	useEffect(() => {
		if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier('⌘');
	}, []);
	return <Kbd aria-hidden="true">{modifier} K</Kbd>;
}

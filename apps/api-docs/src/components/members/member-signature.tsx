interface MemberSignatureProps {
	name: string;
	signature: string;
}

export function MemberSignature({ name, signature }: MemberSignatureProps) {
	const offset = signature.indexOf(name);
	if (offset < 0) return signature;
	return (
		<>
			{signature.slice(0, offset)}
			<strong>{name}</strong>
			{signature.slice(offset + name.length)}
		</>
	);
}

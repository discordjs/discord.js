interface MemberSignatureProps {
	name: string;
	signature: string;
}

export function MemberSignature({ name, signature }: MemberSignatureProps) {
	const offset = signature.indexOf(name);
	if (offset < 0)
		return (
			<>
				<span className="compact:hidden">{signature}</span>
				<strong className="hidden compact:inline-block">{name}</strong>
			</>
		);
	return (
		<>
			<span className="compact:hidden">{signature.slice(0, offset)}</span>
			<strong className="inline-block max-w-full [text-indent:0]">{name}</strong>
			<span className="compact:hidden">{signature.slice(offset + name.length)}</span>
		</>
	);
}

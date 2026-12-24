import { Box } from 'lucide-react';
import { createContext, useContext } from 'react';
export const UnbrandedPackage = createContext<string | undefined>(undefined);
export function PackageMark({ name }: { name: string; ecosystem?: string }) {
	if (useContext(UnbrandedPackage) === name) return null;
	return <Box className="package-mark generic-mark" aria-hidden="true" />;
}

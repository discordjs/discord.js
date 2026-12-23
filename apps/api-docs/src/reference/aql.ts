import { eq, ne, symbols as s, Visibility } from "@graindoc/aql";
import { type FragmentPackage } from "@graindoc/crawler";
import { connect } from "@graindoc/crawler/aql";

export const visible = [eq(s.visibility, Visibility.Public), ne(s.hidden, true)] as const;

export async function query<T>(
  view: FragmentPackage,
  read: (db: ReturnType<typeof connect>) => Promise<T>,
) {
  const db = connect();
  try {
    db.attach(view);
    return await read(db);
  } finally {
    db.close();
  }
}

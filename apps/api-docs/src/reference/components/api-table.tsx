export function ApiTable({
  caption,
  headings,
  className,
  children,
}: {
  caption: string;
  headings: string[];
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div className="api-table-scroll">
      <table className={["api-table", className].filter(Boolean).join(" ")}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}

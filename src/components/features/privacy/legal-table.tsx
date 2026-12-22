interface LegalTableProps {
  head: string[];
  rows: string[][];
}

export function LegalTable({ head, rows }: LegalTableProps) {
  return (
    <div className='my-6 overflow-x-auto'>
      <table className='w-full text-left text-sm'>
        <thead>
          <tr className='border-b'>
            {head.map((cell) => (
              <th key={cell} scope='col' className='py-2 pr-4 font-semibold'>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className='border-b align-top'>
              {row.map((cell, i) => (
                <td
                  key={i}
                  className={
                    i === 0
                      ? "py-2 pr-4 font-medium wrap-anywhere"
                      : "py-2 pr-4 text-muted-foreground"
                  }
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

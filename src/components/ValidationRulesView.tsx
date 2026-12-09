interface ColumnRuleRow {
  col: string;
  header: string;
  editability: string;
  rule: string;
}

const COLUMN_RULES: ColumnRuleRow[] = [
  {
    col: 'A',
    header: 'कार्मिक क्रम संख्या',
    editability: 'Read-only',
    rule: 'Auto-fetched from Google Sheet',
  },
  {
    col: 'B',
    header: 'कर्मचारी का EHRMS कोड',
    editability: 'Lookup key',
    rule: 'Used to search and load employee record',
  },
  {
    col: 'C',
    header: 'कर्मचारी का नाम (हिन्दी में)',
    editability: 'Read-only',
    rule: 'Auto-fetched from Google Sheet',
  },
  {
    col: 'D',
    header: 'कार्यरत स्थल का नाम',
    editability: 'Read-only',
    rule: 'Auto-fetched from Google Sheet',
  },
  {
    col: 'E',
    header: 'मोबाईल नं०',
    editability: 'Read-only',
    rule: 'Auto-fetched from Google Sheet',
  },
  {
    col: 'F',
    header: 'पदनाम',
    editability: 'Read-only',
    rule: 'Auto-fetched from Google Sheet',
  },
  {
    col: 'G',
    header: 'बैंक का नाम',
    editability: 'Editable if Incorrect',
    rule: 'Uppercase English alphabets only',
  },
  {
    col: 'H',
    header: 'शाखा का नाम',
    editability: 'Editable if Incorrect',
    rule: 'Uppercase English alphabets only',
  },
  {
    col: 'I',
    header: 'खाता संख्या',
    editability: 'Editable if Incorrect',
    rule: 'Numeric digits (0-9) only, greater than 10 digits (11+)',
  },
  {
    col: 'J',
    header: 'IFSC CODE',
    editability: 'Editable if Incorrect',
    rule: '11 chars: 4 uppercase letters + 0 + 6 alphanumeric (e.g. SBIN0000643)',
  },
  {
    col: 'K',
    header: 'Name (As per Bank Passbook in English)',
    editability: 'Editable if Incorrect',
    rule: 'Uppercase English alphabets and spaces only (A-Z)',
  },
  {
    col: 'L',
    header: 'Bank Account Detail(Correct/Incorrect)',
    editability: 'Always editable',
    rule: 'Must be "Correct" or "Incorrect"',
  },
];

export function ValidationRulesView() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Sheet Columns &amp; Validation Rules
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
          Mapping and input constraints enforced for the &ldquo;Bank Account Update&rdquo; Google Sheet across both the React interface and Google Apps Script.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-16">Col</th>
                <th className="py-3 px-4">Sheet Header</th>
                <th className="py-3 px-4">Editability</th>
                <th className="py-3 px-4">Format &amp; Validation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {COLUMN_RULES.map((item) => {
                const isConditional = item.editability === 'Editable if Incorrect';
                const isAlways = item.editability === 'Always editable';

                return (
                  <tr key={item.col} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-500">
                      {item.col}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {item.header}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          isAlways
                            ? 'text-blue-800'
                            : isConditional
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.editability}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{item.rule}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

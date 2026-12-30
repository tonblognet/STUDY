import {
  ranepaDeadlines,
  ranepaSources,
  ranepaException,
} from "@/lib/admissions/ranepa-2027";
import { SourceLine } from "@/components/source-line";

export function RanepaDeadlines({ moscow }: { moscow: boolean }) {
  const { dates, admissions } = ranepaSources;
  return (
    <section
      className="section"
      id="admission-2027"
      aria-labelledby="ranepa-dates"
    >
      <div className="section__head">
        <h2 id="ranepa-dates">Бакалавриат и специалитет 2027</h2>
      </div>
      <ul className="ledger">
        {[...ranepaDeadlines(), ...ranepaDeadlines({ additional: true })].map(
          (row) => (
            <li key={row.title} className="ledger__row">
              <div>
                <h3 className="ledger__title">{row.title}</h3>
                <p className="ledger__sub">{row.documents}</p>
                <p className="ledger__sub">{row.enrollment}</p>
              </div>
              <div className="ledger__side">
                <SourceLine
                  url={dates.sourceUrl}
                  year={dates.sourceYear}
                  label="Сроки приёма"
                  checkedAt={dates.checkedAt}
                />
              </div>
            </li>
          ),
        )}
      </ul>
      {moscow && ranepaException && (
        <SourceLine
          url={admissions.sourceUrl}
          year={admissions.sourceYear}
          label="В Москве заочная форма только по договору"
          checkedAt={admissions.checkedAt}
        />
      )}
    </section>
  );
}

import type {
  AdmissionCampaign,
  CampaignFact,
} from "@/lib/university-admission-campaigns";
import { formatDate, formatNumber } from "@/lib/ui/format";

function Fact({
  label,
  fact,
  campaign,
  suffix = "",
  tone,
}: {
  label: string;
  fact: CampaignFact<string | number>;
  campaign: AdmissionCampaign;
  suffix?: string;
  tone?: "budget" | "paid";
}) {
  if (fact.value === null) return null;
  const source = fact.source ? campaign.sources[fact.source] : undefined;
  const text = `${typeof fact.value === "number" ? formatNumber(fact.value) : fact.value}${suffix}`;
  return (
    <div className="fact">
      <dt className="fact__label">{label}</dt>
      <dd
        className={
          text.length > 12 ? "fact__value fact__value--text" : "fact__value"
        }
      >
        <span className={tone ? `mark mark--${tone}` : undefined}>{text}</span>
      </dd>
      {source && (
        <dd className="src">
          {campaign.year} год,{" "}
          <a href={source.url} target="_blank" rel="noreferrer">
            источник
          </a>
          , проверено {formatDate(source.checkedAt)}
          {fact.section ? `. ${fact.section}` : ""}
        </dd>
      )}
    </div>
  );
}

export function UniversityAdmissionCampaign({
  campaign,
}: {
  campaign: AdmissionCampaign;
}) {
  const period = campaign.mainApplicationPeriod;
  return (
    <section
      id="campaign"
      className="section"
      aria-labelledby="admission-campaign-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="admission-campaign-heading">
            Условия приёма {campaign.year}
          </h2>
          <p className="section__lead">
            {campaign.campus}, бакалавриат: {campaign.groups.length} конкурсных
            групп с подтверждёнными сведениями. Здесь два отдельных творческих и
            профессиональных испытания, поэтому группы не участвуют в
            автоматическом подборе по ЕГЭ.
          </p>
        </div>
        <a
          className="out"
          href={campaign.admissionsUrl}
          target="_blank"
          rel="noreferrer"
        >
          Приёмная кампания на сайте вуза
        </a>
      </div>
      <details className="fold">
        <summary className="fold__head">
          Минимальные баллы и сроки основного приёма
        </summary>
        <div className="fold__body stack stack--tight">
          <ul className="bullets">
            {campaign.examMinimums.map((exam) => (
              <li key={exam.title}>
                {exam.title}: минимум {exam.minimum},{" "}
                <a
                  href={campaign.sources[exam.source].url}
                  target="_blank"
                  rel="noreferrer"
                >
                  источник
                </a>
              </li>
            ))}
          </ul>
          <p>
            Основной приём документов: {formatDate(period.opens)} —{" "}
            {formatDate(period.closes)}.{" "}
            <a
              href={campaign.sources[period.source].url}
              target="_blank"
              rel="noreferrer"
            >
              Правила приёма
            </a>
            , {period.section}
          </p>
          <p className="ledger__note">
            Минимальные баллы означают допуск к конкурсу, а не проходной балл.
          </p>
        </div>
      </details>
      <div className="stack stack--loose campaign">
        {campaign.groups.map((group) => (
          <article className="panel panel--line stack" key={group.id}>
            <div className="stack stack--tight">
              <h3>{group.title}</h3>
              <p className="ledger__meta">
                <b>{group.code}</b>
                <span>{group.form}</span>
              </p>
              <p className="ledger__sub">
                {group.profiles.map((profile) => profile.title).join("; ")}
              </p>
              {group.sharedPlaces && (
                <p className="note">
                  Места общие для перечисленных профилей. Указанное количество
                  учитывается один раз.
                </p>
              )}
            </div>
            <dl className="facts">
              <Fact
                label="Срок обучения"
                fact={group.duration}
                campaign={campaign}
              />
              <Fact
                label="Бюджетные места, включая квоты"
                fact={group.budgetPlaces}
                campaign={campaign}
                tone="budget"
              />
              <Fact
                label="Платные места"
                fact={group.paidPlaces}
                campaign={campaign}
                tone="paid"
              />
              <Fact
                label="Тариф на год обучения"
                fact={group.tuition}
                campaign={campaign}
                suffix=" ₽"
              />
            </dl>
            <details className="fold">
              <summary className="fold__head">
                Вступительные испытания по профилям
              </summary>
              <div className="fold__body stack">
                {group.profiles.map((profile) => (
                  <div className="stack stack--tight" key={profile.title}>
                    <h4>{profile.title}</h4>
                    <ul className="bullets">
                      {profile.exams.map((exam) => (
                        <li key={exam}>{exam}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                <p>
                  <a
                    className="out"
                    href={campaign.sources.exams.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Перечень испытаний
                  </a>
                </p>
              </div>
            </details>
          </article>
        ))}
      </div>
      {campaign.notes.length > 0 && (
        <ul className="bullets more">
          {campaign.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

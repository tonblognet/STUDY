import type { Program } from "@/lib/data";
import { DataSourceLink } from "./data-status";

export function ProgramContacts({
  contact,
}: {
  contact: NonNullable<Program["admissionsContact"]>;
}) {
  return (
    <div className="panel stack stack--tight">
      <h3 className="panel__title">Приёмная комиссия факультета</h3>
      {contact.address.value && <address>{contact.address.value}</address>}
      {contact.address.status === "outdated" && (
        <p className="ledger__note">{contact.address.note}</p>
      )}
      {contact.phone.value && <p>{contact.phone.value}</p>}
      {contact.email.value && <p>{contact.email.value}</p>}
      {contact.website.value && (
        <p>
          <a
            className="out"
            href={contact.website.value}
            target="_blank"
            rel="noreferrer"
          >
            Сайт приёмной комиссии
          </a>
        </p>
      )}
      <p>
        <DataSourceLink field={contact.address} />
      </p>
      <p className="ledger__note">
        Это адрес комиссии; место проведения занятий уточните у факультета.
      </p>
    </div>
  );
}

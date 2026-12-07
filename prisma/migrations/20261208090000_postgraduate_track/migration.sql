-- Reindex immutable listing sets already stored before the level was recognized.
UPDATE "CatalogOffering" SET "track" = 'aspirantura'
WHERE "track" IS NULL
  AND lower(regexp_replace(data->>'level', '\s+', ' ', 'g')) LIKE '%подготовка кадров высшей квалификации%'
  AND lower(data->>'level') !~ 'ординатур|ассистентур|бакалавриат|специалитет|магистр|докторантур|переподготов|дополнительн|повышени|профессиональное'
  AND coalesce(data->>'code', '') !~ '^[0-9]{2}\.(08|09)\.';

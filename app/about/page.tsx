import { campusPhotos } from "@/lib/more-campuses";

export const metadata = { title: "О проекте" };
export default function About() {
  return (
    <article className="shell--narrow page prose">
      <h1>О проекте</h1>
      <p>
        «Поступай» — каталог вузов, колледжей и программ России для абитуриентов
        и родителей. Мы собираем требования, места, стоимость и проходные баллы
        из документов учебных заведений и показываем у каждого значения год и
        ссылку на первоисточник.
      </p>
      <p>
        Мы не ранжируем программы за рекламную плату и не обещаем зачисление.
        Наша задача — сделать сложные данные понятными для ответственного
        решения.
      </p>
      <h2 id="photos">Фотографии вузов</h2>
      <p>
        Оригиналы опубликованы на Wikimedia Commons. В панораме мы кадрировали
        снимки и изменили цвет средствами CSS. Для каждого кадра действует
        лицензия оригинала.
      </p>
      <ul>
        {campusPhotos.map((campus) => (
          <li id={`photo-${campus.id}`} key={campus.slug}>
            <a href={campus.original}>
              {campus.title}. {campus.caption}
            </a>{" "}
            — {campus.credit},{" "}
            <a href={campus.license.url}>{campus.license.name}</a>
          </li>
        ))}
      </ul>
    </article>
  );
}

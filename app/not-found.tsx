import { PageState } from "@/components/page-state";

export default function NotFound() {
  return (
    <PageState
      title="Такой страницы нет"
      description="Ссылка устарела или в адресе ошибка. Вуз или программу можно найти в каталоге."
    />
  );
}

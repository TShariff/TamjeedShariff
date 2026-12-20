import { VscMarkdown, VscRocket } from "react-icons/vsc";
import { Page } from "../pages/pages";

export default function PageIcon({ page }: { page?: Page }) {
  return page?.app ? <VscRocket color="#e8a23b" /> : <VscMarkdown color="#6997d5" />;
}

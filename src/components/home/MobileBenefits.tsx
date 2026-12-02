import Link from "next/link";
import { TruckIcon, PaintBrushIcon, CreditCardIcon, CubeIcon, ChatBubbleOvalLeftEllipsisIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";

const benefits = [
  { title: "Доставка", text: "По городу и области", href: "/services/dostavka", icon: TruckIcon },
  { title: "Распил и колеровка", text: "Помощь с материалами", href: "/services", icon: PaintBrushIcon },
  { title: "Удобная оплата", text: "Наличные, карта, кредит", href: "/help/payment", icon: CreditCardIcon },
  { title: "Всё для ремонта", text: "В одном каталоге", href: "/catalog", icon: CubeIcon },
  { title: "Помощь с выбором", text: "Свяжитесь с нами", href: "/contacts", icon: ChatBubbleOvalLeftEllipsisIcon },
  { title: "Бренды магазина", text: "Инструмент и материалы", href: "/brands", icon: ShieldCheckIcon },
];

export default function MobileBenefits() {
  return <section className="mobile-benefits" aria-labelledby="mobile-benefits-title">
    <h2 id="mobile-benefits-title">Почему ДомСтрой?</h2>
    <div>{benefits.map(({ title, text, href, icon: Icon }) => <Link href={href} key={href} prefetch={false}>
      <Icon aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span>
    </Link>)}</div>
  </section>;
}

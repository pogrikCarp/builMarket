"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, Squares2X2Icon, HeartIcon, ShoppingCartIcon, UserIcon } from "@heroicons/react/24/outline";
import { useCart } from "@/components/cart/CartProvider";
import { useFavorites } from "@/components/favorites/FavoriteProvider";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const cart = useCart();
  const favorites = useFavorites();
  const links = [
    { href: "/", label: "Главная", icon: HomeIcon, active: pathname === "/" },
    { href: "/catalog", label: "Каталог", icon: Squares2X2Icon, active: pathname.startsWith("/catalog") },
    { href: "/favorites", label: "Избранное", icon: HeartIcon, count: favorites.itemCount, active: pathname === "/favorites" || pathname === "/personal/favorite" },
    { href: "/basket", label: "Корзина", icon: ShoppingCartIcon, count: cart.itemCount, active: pathname === "/basket" || pathname === "/order" },
    { href: "/personal", label: "Профиль", icon: UserIcon, active: (pathname.startsWith("/personal") && pathname !== "/personal/favorite") || pathname === "/login" || pathname === "/register" },
  ];
  return <nav className="mobile-bottom-nav" aria-label="Основная навигация">
    {links.map(({ href, label, icon: Icon, count, active }) => <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined}>
      <span className="mobile-bottom-nav__icon"><Icon aria-hidden="true" />{Boolean(count) && <span className="mobile-bottom-nav__count" suppressHydrationWarning>{count! > 99 ? "99+" : count}</span>}</span>
      <span>{label}</span>
    </Link>)}
  </nav>;
}

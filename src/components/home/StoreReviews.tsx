import { ChatBubbleLeftRightIcon, MapPinIcon } from "@heroicons/react/24/outline";
import ArrowIcon from "@/components/ArrowIcon";
import { YANDEX_REVIEWS_URL, YANDEX_REVIEWS_WIDGET } from "@/lib/store-links";
import styles from "./StoreReviews.module.css";

export default function StoreReviews({ twoGisUrl }: { twoGisUrl: string | null }) {
  return <section className="home-reviews section-surface py-10" aria-labelledby="store-reviews-title">
    <div className={styles.container}>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <div className={styles.mark}><ChatBubbleLeftRightIcon strokeWidth={1.4} /></div>
          <p className={styles.eyebrow}>Опыт наших покупателей</p>
          <h2 id="store-reviews-title">Отзывы о ДомСтрой</h2>
          <p className={styles.description}>О выборе материалов, покупке инструмента и помощи наших сотрудников — в отзывах на Яндекс Картах.</p>
          <p className={styles.location}><MapPinIcon strokeWidth={1.5} /><span>Наш магазин в Кутузово<br /><span>Верхняя улица, 15/1</span></span></p>
          <div className={styles.actions}>
            <a href={YANDEX_REVIEWS_URL} target="_blank" rel="noreferrer" className={styles.primary}>Все отзывы в Яндексе<ArrowIcon /></a>
            <a href={`${YANDEX_REVIEWS_URL}?add-review`} target="_blank" rel="noreferrer" className={styles.secondary}>Оставить отзыв<ArrowIcon /></a>
            {twoGisUrl && <a href={twoGisUrl} target="_blank" rel="noreferrer" className={styles.secondary}>Наш магазин в 2ГИС<ArrowIcon /></a>}
          </div>
        </div>
        <div className={styles.widget}>
          <iframe src={YANDEX_REVIEWS_WIDGET} title="Отзывы покупателей ДомСтрой на Яндекс Картах" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" width="760" height="550" />
          <a href={YANDEX_REVIEWS_URL} target="_blank" rel="noreferrer" className={styles.source}>ДомСтрой на Яндекс Картах</a>
        </div>
      </div>
    </div>
  </section>;
}

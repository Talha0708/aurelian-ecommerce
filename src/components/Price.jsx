import { money } from "../lib/catalog.mjs";
export default function Price({ product }) {
  const { regular, price } = product;
  return (
    <span className="price-line">
      <strong className={price < regular ? "sale-price" : ""}>
        {money(price)}
      </strong>
      {price < regular && (
        <>
          <del>{money(regular)}</del>
          <span className="discount">
            {Math.round(100 * (1 - price / regular)).toLocaleString("bn-BD")}%
            ছাড়
          </span>
        </>
      )}
    </span>
  );
}

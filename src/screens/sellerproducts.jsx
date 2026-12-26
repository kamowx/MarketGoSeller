import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import SellerBottomnav from "../components/SellerBottomnav";

const USERS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/users";
const PRODUCTS_URL = "https://6af02a41b9925b27ce173abb.mockapi.io/products";
const BUSINESS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/buisness";

function Sellerproducts() {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [promateProduct, setPromateProduct] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editDiscount, setEditDiscount] = useState("0");
  const [editQuantity, setEditQuantity] = useState("");
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState("Все");
  const [activeStatus, setActiveStatus] = useState("Все");

  const [business, setBusiness] = useState(null);
  const [showReviews, setShowReviews] = useState(false);
  const [currentSeller, setCurrentSeller] = useState(null);
  const [promoteDays, setPromoteDays] = useState("");
  const [promoteColor, setPromoteColor] = useState("#ff0000");

  const [showBranches, setShowBranches] = useState(false);
  const [branchCity, setBranchCity] = useState("");
  const [savingBranch, setSavingBranch] = useState(false);

  const cities = ["Бишкек", "Ош", "Манас"];

  const branches = Array.isArray(business?.fillial)
    ? business.fillial
    : business?.fillial
      ? [business.fillial]
      : [];

  const addBranch = async () => {
    if (!branchCity) {
      alert("Выберите город филиала");
      return;
    }

    if (!business) {
      alert("Магазин не найден");
      return;
    }

    if (branches.includes(branchCity)) {
      alert("Филиал в этом городе уже существует");
      return;
    }

    if (savingBranch) return;

    try {
      setSavingBranch(true);

      const response = await axios.put(`${BUSINESS_URL}/${business.id}`, {
        ...business,
        fillial: [...branches, branchCity],
      });

      setBusiness(response.data);
      setBranchCity("");

      alert("Филиал успешно добавлен");
    } catch (error) {
      console.log("Ошибка добавления филиала:", error);
      alert("Не удалось добавить филиал");
    } finally {
      setSavingBranch(false);
    }
  };

  const checkPromotions = async (productsList) => {
    const now = new Date();

    const updatedProducts = await Promise.all(
      productsList.map(async (product) => {
        if (
          (product.promote === true || product.promote === "true") &&
          product.promotefinishdate &&
          new Date(product.promotefinishdate) <= now
        ) {
          try {
            const response = await axios.put(`${PRODUCTS_URL}/${product.id}`, {
              ...product,
              promote: false,
            });

            return response.data;
          } catch (error) {
            console.log("Ошибка завершения продвижения:", error);
            return product;
          }
        }

        return product;
      }),
    );

    return updatedProducts;
  };

  const getProducts = async () => {
    try {
      const uid = localStorage.getItem("uid");

      if (!uid) {
        navigate("/sellersignin");
        return;
      }

      const usersResponse = await axios.get(USERS_URL);

      const currentUser = usersResponse.data.find(
        (item) => String(item.uid) === String(uid),
      );

      if (!currentUser || currentUser.role !== "seller") {
        navigate("/sellersignin");
        return;
      }

      setCurrentSeller(currentUser);

      const productsResponse = await axios.get(PRODUCTS_URL);

      const sellerProducts = productsResponse.data.filter(
        (item) => String(item.userId) === String(currentUser.id),
      );

      const activeProducts = await checkPromotions(sellerProducts);

      setProducts(activeProducts);

      const businessResponse = await axios.get(BUSINESS_URL);

      const sellerBusiness = businessResponse.data.find(
        (item) => String(item.userId) === String(currentUser.id),
      );

      setBusiness(sellerBusiness || null);
    } catch (error) {
      console.log("Ошибка получения товаров:", error);
      console.log("Статус:", error.response?.status);
      console.log("Ответ сервера:", error.response?.data);
      console.log("URL:", error.config?.url);

      alert("Ошибка загрузки: " + (error.response?.status || error.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getProducts();
  }, []);

  const openEdit = (product) => {
    setSelectedProduct(product);
    setEditName(product.name);
    setEditPrice(product.originalPrice ?? product.price);
    setEditDiscount(product.discount ?? "0");
    setEditQuantity(product.quantity ?? 0);
  };

  const saveEdit = async () => {
    if (!editName.trim() || !editPrice || Number(editPrice) <= 0) {
      alert("Заполните название и правильную цену");
      return;
    }

    const discount = Number(editDiscount);

    if (
      editDiscount === "" ||
      !Number.isFinite(discount) ||
      discount < 0 ||
      discount > 100
    ) {
      alert("Скидка должна быть от 0 до 100%");
      return;
    }

    if (
      editQuantity === "" ||
      !Number.isInteger(Number(editQuantity)) ||
      Number(editQuantity) < 0
    ) {
      alert("Введите правильное количество товара");
      return;
    }

    try {
      const originalPrice = Number(editPrice);

      const newPrice = originalPrice - originalPrice * (discount / 100);

      const response = await axios.put(
        `${PRODUCTS_URL}/${selectedProduct.id}`,
        {
          ...selectedProduct,
          name: editName.trim(),
          originalPrice: originalPrice,
          discount: discount,
          price: Number(newPrice.toFixed(2)),
          quantity: Number(editQuantity),
        },
      );

      setProducts(
        products.map((product) =>
          product.id === selectedProduct.id ? response.data : product,
        ),
      );

      setSelectedProduct(null);
      alert("Товар успешно обновлён");
    } catch (error) {
      console.log("Ошибка изменения товара:", error);
      alert("Не удалось изменить товар");
    }
  };

  const deleteProduct = async (id) => {
    const confirmDelete = window.confirm(
      "Вы действительно хотите удалить этот товар?",
    );

    if (!confirmDelete) return;

    try {
      await axios.delete(`${PRODUCTS_URL}/${id}`);

      setProducts(products.filter((product) => product.id !== id));

      alert("Товар удалён");
    } catch (error) {
      console.log("Ошибка удаления товара:", error);
      alert("Не удалось удалить товар");
    }
  };

  const businessReviews = Array.isArray(business?.review)
    ? business.review
    : [];

  const reviewsCount = Number(business?.quantityrating || 0);

  const businessRating =
    reviewsCount > 0 ? Number(business?.rating || 0).toFixed(1) : "Новый";

  const openPromote = (product) => {
    setPromoteDays("");
    setPromoteColor("#ff0000");
    setPromateProduct(product);
  };

  const promotePrice = Number(promoteDays || 0) * 100;

  const categories = [
    "Все",
    ...new Set(
      products
        .map((product) => String(product.category || "").trim())
        .filter(Boolean),
    ),
  ];

  const statuses = [
    "Все",
    ...new Set(
      products
        .map((product) => String(product.status || "").trim())
        .filter(Boolean),
    ),
  ];

  const filteredProducts = products.filter((product) => {
    const productCategory = String(product.category || "").trim();

    const productStatus = String(product.status || "").trim();

    const categoryMatch =
      activeCategory === "Все" || productCategory === activeCategory;

    const statusMatch =
      activeStatus === "Все" || productStatus === activeStatus;

    return categoryMatch && statusMatch;
  });

  const payForPromotion = async () => {
    if (!promateProduct) return;

    if (!promoteDays || ![1, 3, 7].includes(Number(promoteDays))) {
      alert("Выберите срок продвижения");
      return;
    }

    if (!currentSeller) {
      alert("Не удалось получить данные продавца");
      return;
    }

    const currentBalance = Number(currentSeller.balance || 0);

    if (currentBalance < promotePrice) {
      alert(
        `Недостаточно средств на балансе. Нужно ${promotePrice} сом, доступно ${currentBalance} сом.`,
      );
      return;
    }

    const startDate = new Date();
    const finishDate = new Date(startDate);

    finishDate.setDate(finishDate.getDate() + Number(promoteDays));

    const oldBalance = currentBalance;
    const newBalance = oldBalance - promotePrice;

    let sellerUpdated = false;
    let adminUpdated = false;

    let sellerData = null;
    let adminData = null;
    let oldAdminBalance = 0;

    try {
      const usersResponse = await axios.get(USERS_URL);

      const admin = usersResponse.data.find(
        (item) => String(item.role || "").toLowerCase() === "admin",
      );

      if (!admin) {
        alert("Администратор не найден. Оплата отменена.");
        return;
      }

      if (String(admin.id) === String(currentSeller.id)) {
        alert("Ошибка получателя оплаты");
        return;
      }

      oldAdminBalance = Number(admin.balance || 0);

      const userResponse = await axios.put(`${USERS_URL}/${currentSeller.id}`, {
        ...currentSeller,
        balance: newBalance,
      });

      sellerData = userResponse.data;
      sellerUpdated = true;

      const adminResponse = await axios.put(`${USERS_URL}/${admin.id}`, {
        ...admin,
        balance: oldAdminBalance + promotePrice,
      });

      adminData = adminResponse.data;
      adminUpdated = true;

      const productResponse = await axios.put(
        `${PRODUCTS_URL}/${promateProduct.id}`,
        {
          ...promateProduct,
          promote: true,
          promoteprice: promotePrice,
          promotecolor: promoteColor,
          promotestartdate: startDate.toISOString(),
          promotefinishdate: finishDate.toISOString(),
        },
      );

      setCurrentSeller(userResponse.data);

      setProducts((prev) =>
        prev.map((product) =>
          String(product.id) === String(promateProduct.id)
            ? productResponse.data
            : product,
        ),
      );

      setPromateProduct(null);
      setPromoteDays("");
      setPromoteColor("#ff0000");

      alert("Товар успешно продвигается!");
    } catch (error) {
      console.log("Ошибка оплаты продвижения:", error);

      try {
        if (adminUpdated && adminData) {
          await axios.put(`${USERS_URL}/${adminData.id}`, {
            ...adminData,
            balance: oldAdminBalance,
          });
        }

        if (sellerUpdated && sellerData) {
          const rollbackResponse = await axios.put(
            `${USERS_URL}/${sellerData.id}`,
            {
              ...sellerData,
              balance: oldBalance,
            },
          );

          setCurrentSeller(rollbackResponse.data);
        }

        alert("Не удалось оплатить продвижение. Изменения баланса отменены.");
      } catch (rollbackError) {
        console.log("Ошибка возврата денег:", rollbackError);

        alert("Ошибка оплаты и автоматического возврата. Проверьте балансы.");
      }
    }
  };

  return (
    <div className="seller-page">
      <SellerBottomnav />

      <main className="seller-main">
        <div className="seller-header">
          <div>
            <span className="seller-header-small">КАБИНЕТ ПРОДАВЦА</span>

            <h1>Мои товары</h1>

            <p>Управляйте товарами своего магазина</p>
          </div>

          <div className="seller-header-actions">
            <button
              type="button"
              className="seller-branches-button"
              onClick={() => setShowBranches(true)}
            >
              <i className="fa-solid fa-store"></i>
              Филиалы ({branches.length})
            </button>

            <Link to="/addnewproducts" className="seller-add-button">
              <i className="fa-solid fa-plus"></i>
              Добавить товар
            </Link>
          </div>
        </div>

        <div className="seller-statistics">
          <div className="seller-stat-card">
            <div className="seller-stat-icon">
              <i className="fa-solid fa-box"></i>
            </div>

            <div>
              <span>Всего товаров</span>
              <h3>{products.length}</h3>
            </div>
          </div>

          <div className="seller-stat-card">
            <div className="seller-stat-icon">
              <i className="fa-solid fa-circle-check"></i>
            </div>

            <div>
              <span>Активные товары</span>
              <h3>{products.length}</h3>
            </div>
          </div>

          <div className="seller-stat-card">
            <div className="seller-stat-icon">
              <i className="fa-solid fa-cart-shopping"></i>
            </div>

            <div>
              <span>Новые заказы</span>
              <h3>0</h3>
            </div>
          </div>
        </div>

        <div className="seller-reviews-summary">
          <div>
            <span>Рейтинг вашего магазина</span>

            <h2>
              {businessRating}
              <i className="fa-solid fa-star"></i>
            </h2>

            <p>{reviewsCount} оценок покупателей</p>
          </div>

          <button
            className="seller-reviews-button"
            onClick={() => setShowReviews(true)}
          >
            <i className="fa-solid fa-comments"></i>
            Посмотреть отзывы ({businessReviews.length})
          </button>
        </div>

        <div className="seller-products-heading">
          <div>
            <h2>Все товары</h2>
            <p>Список товаров вашего магазина</p>
          </div>

          <span className="seller-products-count">
            {products.length} товара
          </span>
        </div>

        <div className="seller-products-filters">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={activeCategory === category ? "active" : ""}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="seller-products-filters">
          {statuses.map((status) => (
            <button
              key={status}
              type="button"
              className={activeStatus === status ? "active" : ""}
              onClick={() => setActiveStatus(status)}
            >
              {status}
            </button>
          ))}
        </div>

        {loading ? (
          <p>Загрузка товаров...</p>
        ) : (
          <div className="seller-products-grid">
            {filteredProducts.map((product) => (
              <div className="seller-product-card" key={product.id}>
                <div className="seller-product-image">
                  <img src={product.avatar} alt={product.name} />
                </div>

                <div className="seller-product-info">
                  <span className="seller-product-category">
                    {product.status}
                  </span>

                  <br />

                  <span className="seller-product-category">
                    {product.category}
                  </span>

                  <h3>{product.name}</h3>

                  <small>{product.weight} кг</small>

                  <div className="seller-product-rating">
                    <i className="fa-solid fa-star"></i>
                    <strong>{businessRating}</strong>
                    <span>({reviewsCount} оценок)</span>
                  </div>

                  <div className="seller-product-bottom">
                    <div className="seller-product-prices">
                      {Number(product.discount) > 0 && (
                        <del>
                          {Number(
                            product.originalPrice ?? product.price,
                          ).toLocaleString("ru-RU")}{" "}
                          сом
                        </del>
                      )}

                      <strong>
                        {Number(product.price).toLocaleString("ru-RU")} сом
                      </strong>

                      {Number(product.discount) > 0 && (
                        <span className="seller-product-discount">
                          -{product.discount}%
                        </span>
                      )}

                      {(product?.promote === true ||
                        product?.promote === "true") &&
                        product?.promotefinishdate &&
                        new Date(product.promotefinishdate) > new Date() && (
                          <small className="text-com">
                            <details>
                              <summary style={{ color: "red" }}>
                                Этот товар находится на продвижении
                              </summary>
                              Начало:{" "}
                              {product.promotestartdate
                                ? new Date(
                                    product.promotestartdate,
                                  ).toLocaleString("ru-RU")
                                : "—"}
                              <br />
                              Конец:{" "}
                              {new Date(
                                product.promotefinishdate,
                              ).toLocaleString("ru-RU")}
                              <br />
                              Цвет:{" "}
                              <span
                                style={{
                                  display: "inline-block",
                                  width: "14px",
                                  height: "14px",
                                  background: product.promotecolor || "#ff0000",
                                  border: "1px solid #ccc",
                                  verticalAlign: "middle",
                                }}
                              ></span>{" "}
                              {product.promotecolor || "#ff0000"}
                            </details>
                          </small>
                        )}
                    </div>

                    <button
                      className="seller-edit-button"
                      onClick={() => openEdit(product)}
                    >
                      <i className="fa-solid fa-pen"></i>
                      Редактировать
                    </button>

                    <button
                      className="seller-edit-button"
                      onClick={() => openPromote(product)}
                    >
                      <i className="fa-solid fa-pen"></i>
                      Продвигать
                    </button>

                    <button
                      className="seller-delete-button"
                      onClick={() => deleteProduct(product.id)}
                    >
                      <i className="fa-solid fa-trash"></i>
                      Удалить товар
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && products.length > 0 && filteredProducts.length === 0 && (
          <div className="seller-empty">
            <i className="fa-solid fa-filter"></i>
            <h3>Товары не найдены</h3>
            <p>В этой категории или статусе пока нет товаров</p>
          </div>
        )}

        {!loading && products.length === 0 && (
          <div className="seller-empty">
            <i className="fa-solid fa-box-open"></i>
            <h3>Пока нет товаров</h3>
            <p>Добавьте первый товар в свой магазин</p>

            <Link to="/addnewproducts" className="seller-add-button">
              <i className="fa-solid fa-plus"></i>
              Добавить товар
            </Link>
          </div>
        )}
      </main>

      {selectedProduct && (
        <div
          className="seller-modal-overlay"
          onClick={() => setSelectedProduct(null)}
        >
          <div className="seller-modal" onClick={(e) => e.stopPropagation()}>
            <div className="seller-modal-header">
              <div>
                <span>УПРАВЛЕНИЕ ТОВАРОМ</span>
                <h2>Редактировать товар</h2>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setSelectedProduct(null)}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="seller-modal-body">
              <label>Название товара</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />

              <label>Исходная цена товара (сом)</label>
              <input
                type="number"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
              />

              <label>Скидка (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={editDiscount}
                onChange={(e) => setEditDiscount(e.target.value)}
                placeholder="Например: 20"
              />

              <label>Количество товара (шт)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={editQuantity}
                onChange={(e) => setEditQuantity(e.target.value)}
                placeholder="Например: 100"
              />

              <div className="seller-discount-preview">
                <span>Цена после скидки:</span>

                <strong>
                  {editPrice && Number(editPrice) > 0
                    ? (
                        Number(editPrice) *
                        (1 - Number(editDiscount || 0) / 100)
                      ).toLocaleString("ru-RU", {
                        maximumFractionDigits: 2,
                      })
                    : 0}{" "}
                  сом
                </strong>
              </div>

              <button className="seller-modal-save" onClick={saveEdit}>
                Сохранить изменения
              </button>
            </div>
          </div>
        </div>
      )}

      {promateProduct && (
        <div
          className="seller-modal-overlay"
          onClick={() => setPromateProduct(null)}
        >
          <div
            className="seller-promote-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="seller-modal-header">
              <div>
                <span>ПРОДВИЖЕНИЕ ТОВАРА</span>
                <h2>Продвигайте свой товар</h2>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setPromateProduct(null)}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="seller-promote-body">
              <div className="seller-promote-product">
                <img src={promateProduct.avatar} alt={promateProduct.name} />

                <div>
                  <span>ВАШ ТОВАР</span>
                  <h3>{promateProduct.name}</h3>

                  <strong>
                    {Number(promateProduct.price).toLocaleString("ru-RU")} сом
                  </strong>
                </div>
              </div>

              <div className="seller-promote-info">
                <i className="fa-solid fa-bullhorn"></i>

                <div>
                  <h3>Больше внимания вашему товару</h3>

                  <p>
                    Продвижение поможет вашему товару выделиться среди остальных
                    и привлечь больше покупателей.
                  </p>
                </div>
              </div>

              <h3 className="seller-promote-title">Преимущества продвижения</h3>

              <div className="seller-promote-benefits">
                <div>
                  <i className="fa-solid fa-arrow-trend-up"></i>
                  <span>Выше в списке товаров</span>
                </div>

                <div>
                  <i className="fa-solid fa-eye"></i>
                  <span>Больше просмотров</span>
                </div>

                <div>
                  <i className="fa-solid fa-users"></i>
                  <span>Больше потенциальных покупателей</span>
                </div>
              </div>

              <div className="seller-promote-coming">
                <div className="seller-promote-color">
                  <label>Цвет продвижения</label>

                  <div className="seller-promote-color-input">
                    <input
                      type="color"
                      value={promoteColor}
                      onChange={(e) => setPromoteColor(e.target.value)}
                    />

                    <span>{promoteColor}</span>
                  </div>
                </div>

                <select
                  className="seller-promote-select"
                  value={promoteDays}
                  onChange={(e) => setPromoteDays(e.target.value)}
                >
                  <option value="">Выберите срок продвижения</option>
                  <option value="1">1 день — 100 сом</option>
                  <option value="3">3 дня — 300 сом</option>
                  <option value="7">7 дней — 700 сом</option>
                </select>

                <div className="seller-promote-price">
                  <span>Стоимость продвижения</span>
                  <strong>{promotePrice.toLocaleString("ru-RU")} сом</strong>
                </div>

                <div className="seller-promote-balance">
                  <span>Ваш баланс</span>

                  <strong>
                    {Number(currentSeller?.balance || 0).toLocaleString(
                      "ru-RU",
                    )}{" "}
                    сом
                  </strong>
                </div>
              </div>

              <button
                className="seller-promote-close-button"
                onClick={payForPromotion}
                disabled={!promoteDays}
              >
                Оплатить и продвигать
              </button>
            </div>
          </div>
        </div>
      )}

      {showReviews && (
        <div
          className="seller-modal-overlay"
          onClick={() => setShowReviews(false)}
        >
          <div
            className="seller-reviews-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="seller-modal-header">
              <div>
                <span>ОТЗЫВЫ ПОКУПАТЕЛЕЙ</span>
                <h2>Отзывы о магазине</h2>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setShowReviews(false)}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="seller-reviews-rating">
              <strong>{businessRating}</strong>
              <i className="fa-solid fa-star"></i>
              <span>{reviewsCount} оценок</span>
            </div>

            <div className="seller-reviews-list">
              {businessReviews.length > 0 ? (
                businessReviews.map((review, index) => (
                  <div className="seller-review-item" key={index}>
                    <div className="seller-review-avatar">
                      <i className="fa-solid fa-user"></i>
                    </div>

                    <div className="seller-review-content">
                      <h4>
                        {typeof review === "string"
                          ? "Покупатель"
                          : review.firstname ||
                            review.name ||
                            review.userName ||
                            "Покупатель"}
                      </h4>

                      <p>
                        {typeof review === "string"
                          ? review
                          : review.reviews ||
                            review.text ||
                            review.comment ||
                            review.review ||
                            "Отзыв без текста"}
                      </p>

                      {review.rating && (
                        <span className="seller-review-stars">
                          {"★".repeat(Number(review.rating))}
                        </span>
                      )}

                      {review.date && <small>{review.date}</small>}
                    </div>
                  </div>
                ))
              ) : (
                <div className="seller-reviews-empty">
                  <i className="fa-solid fa-comments"></i>
                  <h3>Пока нет отзывов</h3>
                  <p>Отзывы покупателей появятся здесь</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showBranches && (
        <div
          className="seller-modal-overlay"
          onClick={() => setShowBranches(false)}
        >
          <div
            className="seller-modal seller-branches-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="seller-modal-header">
              <div>
                <span>УПРАВЛЕНИЕ МАГАЗИНОМ</span>
                <h2>Филиалы магазина</h2>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setShowBranches(false)}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="seller-modal-body">
              <div className="seller-branches-info">
                <i className="fa-solid fa-store"></i>

                <div>
                  <h3>{business?.name || "Мой магазин"}</h3>
                  <p>Всего филиалов: {branches.length}</p>
                </div>
              </div>

              <label>Выберите город филиала</label>

              <select
                className="seller-branches-select"
                value={branchCity}
                onChange={(e) => setBranchCity(e.target.value)}
              >
                <option value="">Выберите город</option>

                {[...new Set(cities)].map((city) => (
                  <option
                    key={city}
                    value={city}
                    disabled={branches.includes(city)}
                  >
                    {city}
                    {branches.includes(city) ? " — уже добавлен" : ""}
                  </option>
                ))}
              </select>

              <button
                className="seller-branch-add-button"
                onClick={addBranch}
                disabled={savingBranch || !branchCity || !business}
              >
                <i className="fa-solid fa-plus"></i>

                {savingBranch ? "Добавление..." : "Добавить филиал"}
              </button>

              <div className="seller-branches-list">
                <h3>Мои филиалы ({branches.length})</h3>

                {branches.length > 0 ? (
                  branches.map((city, index) => (
                    <div
                      className="seller-branch-item"
                      key={`${city}-${index}`}
                    >
                      <div className="seller-branch-icon">
                        <i className="fa-solid fa-location-dot"></i>
                      </div>

                      <div>
                        <strong>{city}</strong>
                        <span>Филиал магазина</span>
                      </div>

                      <i className="fa-solid fa-circle-check seller-branch-check"></i>
                    </div>
                  ))
                ) : (
                  <div className="seller-branches-empty">
                    <i className="fa-solid fa-store-slash"></i>
                    <h3>Пока нет филиалов</h3>
                    <p>Выберите город и добавьте свой первый филиал</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Sellerproducts;

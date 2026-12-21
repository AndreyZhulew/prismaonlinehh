const variant = Number(new URLSearchParams(location.search).get("v"));
const brands = ["Стык", "Поток", "Калибр", "Фитинг", "Магистраль"];
const view =
  Number.isInteger(variant) && variant >= 1 && variant <= 5 ? variant : 1;
document.body.className = "v" + view;
document.querySelector("#brand").textContent = brands[view - 1];
document.title = "Заявка № 853933 · " + brands[view - 1];
const $ = (s) => document.querySelector(s);
const write = (s, t) => ($(s).textContent = t);
const money = (k) => new Intl.NumberFormat("ru-RU").format(k / 100) + " ₽";
function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}
function start(data) {
  const { items, payer, invoice } = data;
  const matches = items.filter((i) => i.status === "matched");
  const total = matches.reduce((v, i) => v + i.lineTotalKopecks, 0);
  if (
    total !== data.totalKopecks ||
    matches.length !== 9 ||
    items.length !== 10 ||
    matches.some((i) => i.quantity * i.unitPriceKopecks !== i.lineTotalKopecks)
  )
    throw Error("Несоответствие счёту");
  write("h1", "Заявка № " + data.number);
  write("#company span", payer.name);
  for (const [title, value] of Object.entries({
    ИНН: payer.inn,
    КПП: payer.kpp,
    Адрес: payer.address,
    Почта: payer.email,
  })) {
    add($("dl"), "dt", title);
    add($("dl"), "dd", value);
  }
  write("#details", payer.name);
  $("#company").disabled = false;
  $("#company").onclick = () => $("dialog").showModal();
  const stages = [
    [
      "Заявка получена",
      "Мы получили список из 10 позиций. Дальше проверим наличие у поставщиков. От вас пока ничего не требуется.",
    ],
    [
      "Подобрано 9 из 10 позиций",
      "Ищем тройник DN160/110 45°. Когда завершим подбор, вы сможете проверить предложение. Пока ничего делать не нужно.",
    ],
    [
      "Предложение готово",
      "Проверьте 9 подобранных товаров и скачайте счёт. Тройник не нашли. В этом сценарии отгрузка начнётся после оплаты.",
    ],
    [
      "Товары отгружены",
      "После поступления оплаты передали 9 позиций в доставку. Тройник не вошёл в заказ. От вас ничего не требуется.",
    ],
  ];
  let stage = 1,
    filter;
  const buttons = [...document.querySelectorAll(".tabs button")];
  function render() {
    const query = $("input").value.trim().toLowerCase();
    const body = $("tbody");
    body.replaceChildren();
    buttons.forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === filter)),
    );
    for (const item of items) {
      const ready = stage > 0 && item.status === "matched";
      if (filter && filter !== (ready ? 1 : 2)) continue;
      if (
        ![
          item.clientName,
          ready ? item.supplierName : "",
          ready ? item.supplierSku : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(query)
      )
        continue;
      const row = body.insertRow();
      const cell = row.insertCell();
      const product = add(cell, "button", "");
      product.className = "product";
      product.setAttribute("aria-haspopup", "dialog");
      row.onclick = () => openItem(item, ready, stage);

      const icon = add(product, "i", "");
      icon.className = ready ? "part p" + item.id : "part missing";
      icon.setAttribute("aria-hidden", "true");
      const names = add(product, "span", "");
      add(
        names,
        "b",
        ready
          ? item.supplierName
          : stage === 0
            ? "Ожидает проверки"
            : stage === 1
              ? "В подборе"
              : "Нет предложения",
      );
      add(names, "small", "В заявке: " + item.clientName);
      if (!ready) row.className = "pending";
      function field(label, text) {
        const c = row.insertCell();
        c.dataset.label = label;
        add(c, "span", text);
        return c;
      }
      field("Количество", item.quantity + " " + item.unit);
      field("Цена", ready ? money(item.unitPriceKopecks) : "—");
      field("Сумма", ready ? money(item.lineTotalKopecks) : "—");
      const eta = ready && stage < 3 ? item.shippingEta : null;
      const shipping = field(
        "Отгрузка",
        eta
          ? eta.replace(" после оплаты", "")
          : ready
            ? "Отгружено"
            : stage > 1
              ? "Не входит в счёт"
              : "Уточняется",
      );
      if (eta) add(shipping, "small", "после оплаты");
    }
    $("#empty").hidden = body.rows.length > 0;
  }
  function update() {
    write("#trigger", options[stage].textContent);
    options.forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === stage)),
    );
    filter = 0;
    $("input").value = "";
    write("#heading", stages[stage][0]);
    write("#message", stages[stage][1]);
    document.querySelectorAll("li").forEach((el, i) => {
      el.className =
        i < stage || stage === 3 ? "done" : i === stage ? "now" : "";
      el.setAttribute("aria-current", i === stage ? "step" : "false");
    });
    write("#bill", stage ? "Счёт № " + invoice.number : "Счёт");
    write(
      "#payment",
      stage === 3 ? "Оплачен" : stage ? "Не оплачен" : "Не выставлен",
    );
    $("#payment").className = stage === 3 ? "paid" : "";
    write("#amount", stage ? money(total) : "Расчёт впереди");
    write(
      "#note",
      [
        "Счёт появится после подбора товаров.",
        "За 9 позиций. Итог может измениться.",
        "За 9 позиций без тройника.",
        "Оплачены 9 позиций.",
      ][stage],
    );
    $("a").hidden = !stage;
    buttons.forEach(
      (b, i) =>
        (b.textContent = [
          "Все 10",
          "Подобрано " + (stage ? 9 : 0),
          stage === 0
            ? "Ожидают 10"
            : stage === 1
              ? "В подборе 1"
              : "Без предложения 1",
        ][i]),
    );
    render();
  }
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        filter = i;
        render();
      }),
  );
  $("input").oninput = render;
  const options = [...document.querySelectorAll("#choices button")];
  const trigger = $("#trigger"),
    menu = $("#choices");
  function toggle(on) {
    menu.inert = !on;
    trigger.setAttribute("aria-expanded", String(on));
    if (on) options[stage].focus({ preventScroll: true });
  }
  trigger.onclick = () => toggle(menu.inert);
  options.forEach(
    (b, i) =>
      (b.onclick = () => {
        stage = i;
        toggle(false);
        trigger.focus();
        update();
      }),
  );
  $(".picker").onkeydown = (e) => {
    if (e.key === "Escape") {
      toggle(false);
      trigger.focus();
    }
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (menu.inert) return toggle(true);
      options[
        (options.indexOf(document.activeElement) +
          (e.key === "ArrowDown" ? 1 : 3)) %
          4
      ].focus();
    }
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".picker")) toggle(false);
  });
  $(".picker").onfocusout = (e) => {
    if (e.relatedTarget && !$(".picker").contains(e.relatedTarget))
      toggle(false);
  };

  update();
  trigger.disabled = false;
  $("#loading").hidden = true;
  $("#desk").hidden = false;
}
fetch("materials/order.json")
  .then((r) => r.json())
  .then(start)
  .catch(() =>
    write("#loading", "Не удалось загрузить заявку. Обновите страницу."),
  );

function openItem(item, ready, stage) {
  const d = $("#goods");
  write(
    "#goods .kicker",
    ready ? "Артикул " + item.supplierSku : "Позиция № " + item.id,
  );
  write("#product-name", ready ? item.supplierName : item.clientName);
  $("#goods i").className = ready ? "part p" + item.id : "part missing";
  const list = $("#goods dl");
  list.replaceChildren();
  const fields = ready
    ? {
        "В заявке": item.clientName,
        Количество: item.quantity + " " + item.unit,
        "Цена за единицу": money(item.unitPriceKopecks),
        Сумма: money(item.lineTotalKopecks),
        Отгрузка: stage === 3 ? "Отгружено" : item.shippingEta,
      }
    : {
        Количество: item.quantity + " " + item.unit,
        Подбор:
          stage === 0
            ? "Ожидает проверки"
            : stage === 1
              ? "Ищем поставщика"
              : "Нет предложения",
      };
  for (const [k, v] of Object.entries(fields)) {
    add(list, "dt", k);
    add(list, "dd", v);
  }
  write(
    "#caption",
    ready
      ? "Иллюстрация для примера. Внешний вид может отличаться."
      : "Позиция не включена в сумму счёта.",
  );
  d.showModal();
}
document.querySelectorAll("dialog").forEach((d) => {
  function dismiss() {
    if (d.classList.contains("closing")) return;
    d.classList.add("closing");
    setTimeout(
      () => {
        d.close();
        d.classList.remove("closing");
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 170,
    );
  }
  d.querySelector("button").onclick = dismiss;
  d.oncancel = (e) => {
    e.preventDefault();
    dismiss();
  };
  d.onclick = (e) => {
    const b = d.getBoundingClientRect();
    if (
      e.target === d &&
      (e.clientX < b.left ||
        e.clientX > b.right ||
        e.clientY < b.top ||
        e.clientY > b.bottom)
    )
      dismiss();
  };
});

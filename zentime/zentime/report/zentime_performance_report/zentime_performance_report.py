import frappe
from frappe.query_builder.functions import Count, Sum
from frappe.utils import getdate, add_days, flt


def execute(filters=None):

    filters = frappe._dict(filters or {})

    if frappe.session.user != "Administrator":
        frappe.throw("Access Denied", frappe.PermissionError)

    columns = [
        {"label": "Module", "fieldname": "module",
         "fieldtype": "Data", "width": 150},

        {"label": "Transaction", "fieldname": "transaction",
         "fieldtype": "Data", "width": 200},

        {"label": "Count", "fieldname": "count",
         "fieldtype": "Int", "width": 120},

        {"label": "Amount", "fieldname": "amount",
         "fieldtype": "Currency", "options": "currency", "width": 180}
    ]

    if not all([filters.company, filters.from_date, filters.to_date]):
        return columns, []

    if getdate(filters.from_date) > getdate(filters.to_date):
        frappe.throw("Invalid Date Range")

    currency = frappe.db.get_value(
        "Company", filters.company, "default_currency"
    )

    if not currency:
        frappe.throw("Invalid Company")

    transactions = [
        ("Selling", "Sales Order", "transaction_date", "base_grand_total"),
        ("Buying", "Purchase Order", "transaction_date", "base_grand_total"),
        ("Manufacturing", "Work Order", "creation", None),
        ("Stock", "Stock Entry", "posting_date", None),
        ("Stock", "Delivery Note", "posting_date", None),
        ("Stock", "Purchase Receipt", "posting_date", None),
        ("Accounts", "Sales Invoice", "posting_date", "base_grand_total"),
        ("Accounts", "Purchase Invoice", "posting_date", "base_grand_total"),
        ("Accounts", "Payment Entry", "posting_date", None),
        ("Support", "Warranty Claim", "complaint_date", None)
    ]

    data = []

    # Query Builder
    for module, doctype, date_field, amount_field in transactions:

        dt = frappe.qb.DocType(doctype)
        date = dt[date_field]

        query = (
            frappe.qb.from_(dt)
            .select(Count(dt.name).as_("count"))
            .where(dt.company == filters.company)
            .where(date >= getdate(filters.from_date))
            .where(date < add_days(getdate(filters.to_date), 1))
        )

        if doctype == "Warranty Claim":
            query = query.where(dt.docstatus != 2)
        else:
            query = query.where(dt.docstatus == 1)

        if amount_field:
            query = query.select(
                Sum(dt[amount_field]).as_("amount")
            )

        result = query.run(as_dict=True)[0]

        data.append({
            "module": module,
            "transaction": doctype,
            "count": result["count"],
            "amount": flt(result.get("amount")) if amount_field else None,
            "currency": currency
        })

    # Chart
    chart = {
        "data": {
            "labels": [row["transaction"] for row in data],
            "datasets": [{
                "name": "Transaction Count",
                "values": [row["count"] for row in data]
            }]
        },
        "type": "bar",
        "colors": ["blue"]
    }

    # Summary Cards
    summary = [
        {
            "label": "Sales Order Value",
            "value": data[0]["amount"],
            "datatype": "Currency",
            "currency": currency
        },
        {
            "label": "Purchase Order Value",
            "value": data[1]["amount"],
            "datatype": "Currency",
            "currency": currency
        },
        {
            "label": "Work Orders",
            "value": data[2]["count"],
            "datatype": "Int"
        },
        {
            "label": "Warranty Claims",
            "value": data[9]["count"],
            "datatype": "Int"
        }
    ]

    return columns, data, None, chart, summary
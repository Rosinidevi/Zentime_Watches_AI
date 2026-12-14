# AI
import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt

class WarrantyServiceOrder(Document):
    def on_submit(self):

        # Newly added condition
        if self.service_decision == "Replace":
            return

        # Existing Repair code
        if self.stock_entry:
            frappe.throw(_("Stock Entry already exists"))
        if not self.parts_used:
            frappe.throw(_("Please add parts before submitting"))
        if not self.warranty_claim:
            frappe.throw(_("Please select a Warranty Claim"))
        claim = frappe.get_doc("Warranty Claim", self.warranty_claim)
        company = claim.company
        if not company:
            frappe.throw(_("Company is missing in Warranty Claim"))
        expense_account = frappe.db.get_value(
            "Account",
            {
                "name": "Warranty Repair Expenses - ZW",
                "company": company,
                "is_group": 0
            },
            "name"
        )
        if not expense_account:
            frappe.throw(
                _("Warranty Repair Expenses account not found for company {0}").format(company)
            )
        stock_entry = frappe.new_doc("Stock Entry")
        stock_entry.stock_entry_type = "Material Issue"
        stock_entry.company = company
        for row in self.parts_used:
            if not row.item_code:
                frappe.throw(_("Please select Item Code"))
            if flt(row.quantity) <= 0:
                frappe.throw(_("Quantity must be greater than zero"))
            if not row.source_warehouse:
                frappe.throw(_("Please select Source Warehouse"))
            stock_entry.append("items", {
                "item_code": row.item_code,
                "qty": flt(row.quantity),
                "s_warehouse": row.source_warehouse,
                "expense_account": expense_account
            })
        stock_entry.insert()
        stock_entry.submit()
        self.db_set("stock_entry", stock_entry.name)

        
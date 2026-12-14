# AI
import frappe
from frappe.model.document import Document

class WarrantyRework(Document):

    def before_submit(self):
        if self.rework_status != "Completed":
            frappe.throw("Please complete the Rework before submitting.")
import frappe
from frappe.utils import now_datetime

def validate_downtime(doc, method=None):
    now = now_datetime()
    for row in doc.time_logs:
        if not row.from_time or row.to_time:
            continue
        downtime = frappe.get_all("Downtime Entry",
            filters={"from_time": ["<=", now],"to_time": [">", now],"docstatus": ["!=", 2]},
            fields=["workstation", "operator"]
        )
        for d in downtime:
            if d.workstation == doc.workstation:
                frappe.throw("Workstation is under downtime.")
            if d.operator and d.operator == row.employee:
                frappe.throw("Employee is Assigned as Operator")

#AI
def validate_quality_inspection(doc, method=None):

    if not doc.quality_inspection:
        frappe.throw("Quality Inspection is mandatory.")

    qi = frappe.get_doc("Quality Inspection", doc.quality_inspection)

    if qi.reference_type != "Job Card" or qi.reference_name != doc.name:
        frappe.throw("Invalid Quality Inspection reference.")

    if qi.docstatus != 1:
        frappe.throw("Please submit the Quality Inspection first.")

    if qi.status != "Accepted":
        frappe.throw("Quality Inspection is rejected. Cannot submit Job Card.")
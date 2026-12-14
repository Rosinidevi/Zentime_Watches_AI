import frappe
frappe.utils.logger.set_log_level("DEBUG")
watch_logger = frappe.logger("watch_customization", allow_site=True)
warranty_logger = frappe.logger("warranty_claim", allow_site=True)
def log_watch_customization(doc, method):
    watch_logger.info(f"{method} | {doc.name} | {frappe.session.user}")
def log_warranty_claim(doc, method):
    msg = f"{doc.name} | {doc.workflow_state} | {frappe.session.user}"
    if doc.workflow_state == "Rejected":
        warranty_logger.warning(msg)
    elif doc.workflow_state == "Approved":
        warranty_logger.info(msg)
    else:
        warranty_logger.debug(msg)
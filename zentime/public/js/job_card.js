frappe.ui.form.on("Job Card", {
    refresh(frm) {
        if (!frm.is_new() &&
            frm.doc.docstatus === 0 &&
            frm.events.is_job_done(frm) &&
            !frm.doc.quality_inspection) {
            frm.add_custom_button("Create Quality Inspection", () => {
                frappe.new_doc("Quality Inspection", {
                    inspection_type: "In Process",
                    reference_type: "Job Card",
                    reference_name: frm.doc.name,
                    item_code: frm.doc.production_item,
                    quality_inspection_template:
                        frm.doc.quality_inspection_template
                });
            });
        }
    }
});
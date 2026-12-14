/*Without AI

frappe.ui.form.on('Warranty Rework',{
    refresh(frm){
        if(frm.doc.docstatus==1&&frm.doc.rework_status=="Completed"){
            frm.add_custom_button('Create Delivery Note', () => {
                frappe.new_doc('Delivery Note' , {
                    customer: frm.doc.customer,
                    custom_warranty_rework: frm.doc.name,
                    items: [{item_code: frm.doc.item_code, qty: 1, rate:0, warehouse: "Warranty Returns - ZW", amount: 0}]
                });
            });
        }
    }
});



*/
frappe.ui.form.on('Warranty Rework', {
    refresh(frm) {

        if (frm.doc.docstatus == 1 &&
            frm.doc.rework_status == "Completed") {

            frm.add_custom_button('Create Delivery Note', async () => {

                // Fetch original Serial Number details
                const { message: sn } = await frappe.db.get_value(
                    'Serial No', frm.doc.serial_no,
                    ['batch_no', 'warehouse', 'item_code']
                );

                // Check warehouse and item
                if (!sn || sn.warehouse !== "Warranty Returns - ZW" ||
                    sn.item_code !== frm.doc.item_code) {
                    return frappe.msgprint("Watch is not available in Warranty Returns.");
                }

                frappe.new_doc('Delivery Note', {
                    customer: frm.doc.customer,
                    custom_warranty_rework: frm.doc.name,
                    ignore_pricing_rule: 1,

                    items: [{
                        item_code: frm.doc.item_code,
                        qty: 1,
                        rate: 0,
                        amount: 0,
                        price_list_rate: 0,
                        discount_percentage: 100,
                        is_free_item: 1,

                        warehouse: "Warranty Returns - ZW",

                        use_serial_batch_fields: 1,
                        serial_no: frm.doc.serial_no,
                        batch_no: sn.batch_no
                    }]
                });
            });
        }
    }
});
frappe.ui.form.on('Warranty Claim', {
    async refresh(frm) {

        // Service Order Button
        const { message: serial } = await frappe.db.get_value(
            'Serial No', frm.doc.serial_no, 'warehouse'
        );

        if (frm.doc.workflow_state === "Approved" &&
            serial?.warehouse === "Warranty Returns - ZW") {

            frm.add_custom_button('Service Order', () => {

                frappe.new_doc('Warranty Service Order', {
                    warranty_claim: frm.doc.name,
                    customer: frm.doc.customer,
                    item_code: frm.doc.item_code,
                    serial_no: frm.doc.serial_no
                });

            });
        }


        //AI
        if (frm.doc.workflow_state !== "Approved") return;

        frm.add_custom_button('Receive Watch', async () => {

            // Fetch Serial Number details
            const { message: sn } = await frappe.db.get_value(
                'Serial No', frm.doc.serial_no,
                ['item_code', 'batch_no', 'status']
            );

            if (!sn || sn.status !== 'Delivered')
                return frappe.msgprint('Watch must be delivered first.');

            if (sn.item_code !== frm.doc.item_code || !sn.batch_no)
                return frappe.msgprint('Check Item Code and Batch Number.');


            // Check existing Stock Entry
            const existing = await frappe.db.get_list('Stock Entry', {
                filters: {
                    custom_warranty_claim: frm.doc.name,
                    purpose: 'Material Receipt',
                    docstatus: ['!=', 2]
                },
                fields: ['name'],
                limit: 1
            });

            if (existing.length)
                return frappe.msgprint('Stock Entry already exists.');


            // Fetch Stock UOM
            const { message: item } = await frappe.db.get_value(
                'Item', frm.doc.item_code, 'stock_uom'
            );

            if (!item || !item.stock_uom)
                return frappe.msgprint('Stock UOM is missing.');


            const warehouse = 'Warranty Returns - ZW';


            // Create Stock Entry
            frappe.new_doc('Stock Entry', {
                stock_entry_type: 'Material Receipt',
                company: frm.doc.company,
                to_warehouse: warehouse
            }, doc => {

                doc.custom_warranty_claim = frm.doc.name;

                // Remove existing empty rows
                frappe.model.clear_table(doc, 'items');

                // Add a new row
                let row = frappe.model.add_child(doc, 'items');

                row.item_code = frm.doc.item_code;
                row.qty = 1;
                row.t_warehouse = warehouse;

                row.stock_uom = item.stock_uom;
                row.uom = item.stock_uom;
                row.conversion_factor = 1;

                row.use_serial_batch_fields = 1;
                row.serial_no = frm.doc.serial_no;
                row.batch_no = sn.batch_no;
            });

        });
    }
});
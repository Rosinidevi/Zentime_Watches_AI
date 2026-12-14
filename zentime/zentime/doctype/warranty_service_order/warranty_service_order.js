/*without AI
frappe.ui.form.on('Warranty Service Order', {
    refresh(frm) {
        if (!frm.is_new() && frm.doc.service_decision === "Repair") {
            frm.add_custom_button(__('Rework'), function() {
                frappe.new_doc('Warranty Rework', {
                    warranty_service_order: frm.doc.name,
                    warranty_claim: frm.doc.warranty_claim,
                    customer: frm.doc.customer,
                    item_code: frm.doc.item_code,
                    serial_no: frm.doc.serial_no
                })
            });

        }
        else{
            //sam
            if (!frm.is_new() && frm.doc.service_decision === "Replace"&& frm.doc.docstatus==1 ){
                frm.add_custom_button('Replace', function(){
                frappe.msgprint("Make a Replacement...")
                frappe.new_doc('Delivery Note', {
                    customer: frm.doc.customer,
                    items: [{item_code: frm.doc.item_code, qty: 1, rate: 0, amount: 0}]
                })
            })
            }

        }
    }
});
 */

    frappe.ui.form.on('Warranty Service Order', {
        refresh(frm) {

            // Existing Repair Flow
            if (!frm.is_new() && frm.doc.service_decision === "Repair") {

                frm.add_custom_button(__('Rework'), function() {

                    frappe.new_doc('Warranty Rework', {
                        warranty_service_order: frm.doc.name,
                        warranty_claim: frm.doc.warranty_claim,
                        customer: frm.doc.customer,
                        item_code: frm.doc.item_code,
                        serial_no: frm.doc.serial_no
                    });
                });

            }
            else {

                // Replacement Flow
                if (!frm.is_new() &&
                    frm.doc.service_decision === "Replace" &&
                    frm.doc.docstatus == 1) {

                    replacement_buttons(frm);

                }
            }
        }
    });


    // Check Stock Entry and show appropriate button

    async function replacement_buttons(frm) {

        // Check existing Delivery Note
        const delivery = await frappe.db.get_list('Delivery Note', {
            filters: {
                custom_warranty_service_order: frm.doc.name,
                docstatus: ['!=', 2]
            },
            fields: ['name'],
            limit: 1
        });

        if (delivery.length) {

            frm.add_custom_button('View Delivery Note', () => {
                frappe.set_route(
                    'Form', 'Delivery Note', delivery[0].name
                );
            });

            return;
        }


        // Check existing Stock Entry
        const stock = await frappe.db.get_list('Stock Entry', {
            filters: {
                custom_warranty_service_order: frm.doc.name,
                purpose: ['in', ['Material Transfer', 'Repack']],
                docstatus: ['!=', 2]
            },
            fields: ['name', 'docstatus'],
            limit: 1
        });


        if (stock.length && stock[0].docstatus == 1) {

            // Old watch processing completed
            frm.add_custom_button(
                'Create Replacement Delivery Note', () => {

                    replacement_delivery(frm);

                }
            );

        }
        else if (stock.length) {

            // Stock Entry exists but not submitted
            frm.add_custom_button('View Stock Entry', () => {

                frappe.set_route(
                    'Form', 'Stock Entry', stock[0].name
                );

            });

        }
        else {

            // Old watch not yet processed
            frm.add_custom_button('Replace', () => {

                inspection_dialog(frm);

            });

        }
    }


    // Returned Watch Inspection Dialog

    function inspection_dialog(frm) {

        let d = new frappe.ui.Dialog({

            title: 'Returned Watch Inspection',

            fields: [
                {
                    label: 'Item Code',
                    fieldname: 'item_code',
                    fieldtype: 'Data',
                    default: frm.doc.item_code,
                    read_only: 1
                },
                {
                    label: 'Serial Number',
                    fieldname: 'serial_no',
                    fieldtype: 'Data',
                    default: frm.doc.serial_no,
                    read_only: 1
                },
                {
                    label: 'Watch Condition',
                    fieldname: 'condition',
                    fieldtype: 'Select',
                    options: '\nWorking but poor quality\nDefective',
                    reqd: 1
                },
                {
                    label: 'Remarks',
                    fieldname: 'remarks',
                    fieldtype: 'Small Text',
                    reqd: 1
                }
            ],

            primary_action_label: 'Proceed',

            async primary_action(values) {

                await process_watch(frm, values, d);

            }
        });

        d.show();
    }


    // Material Transfer or Repack

    async function process_watch(frm, values, d) {

        // Fetch Serial Number details
        const { message: sn } = await frappe.db.get_value(
            'Serial No', frm.doc.serial_no,
            ['batch_no', 'warehouse', 'company', 'item_code']
        );

        // Validate warehouse and item
        if (!sn || sn.warehouse !== "Warranty Returns - ZW" ||
            sn.item_code !== frm.doc.item_code) {

            return frappe.msgprint(
                "Watch is not available in Warranty Returns"
            );
        }

        // Fetch Stock UOM
        const { message: item } = await frappe.db.get_value(
            'Item', frm.doc.item_code, 'stock_uom'
        );

        if (!item || !item.stock_uom)
            return frappe.msgprint("Stock UOM is missing");


        // Decide Stock Entry Type
        let entry_type;

        if (values.condition === "Working but poor quality") {
            entry_type = "Material Transfer";
        }
        else {
            entry_type = "Repack";
        }


        // Create Stock Entry
        frappe.new_doc('Stock Entry', {

            stock_entry_type: entry_type,
            company: sn.company

        }, doc => {

            doc.custom_warranty_service_order = frm.doc.name;
            doc.custom_warranty_claim = frm.doc.warranty_claim;
            doc.remarks = values.condition + "\n" + values.remarks;

            // Remove empty rows
            frappe.model.clear_table(doc, 'items');

            // Add returned watch
            let row = frappe.model.add_child(doc, 'items');

            row.item_code = frm.doc.item_code;
            row.qty = 1;

            row.s_warehouse = "Warranty Returns - ZW";

            row.stock_uom = item.stock_uom;
            row.uom = item.stock_uom;
            row.conversion_factor = 1;

            row.use_serial_batch_fields = 1;
            row.serial_no = frm.doc.serial_no;
            row.batch_no = sn.batch_no;


            // Target warehouse only for Material Transfer
            if (values.condition === "Working but poor quality") {

                row.t_warehouse = "Second Quality - ZW";

            }

        });

        d.hide();
    }


    // Create Replacement Delivery Note

    async function replacement_delivery(frm) {

        // Find next available watch with a different Serial Number
        const serials = await frappe.db.get_list('Serial No', {

            filters: {
                item_code: frm.doc.item_code,
                warehouse: "Finished Goods - ZW",
                status: "Active",
                name: ['!=', frm.doc.serial_no]
            },

            fields: ['name', 'batch_no', 'company'],
            order_by: 'name asc',
            limit: 1
        });


        // Check availability
        if (!serials.length) {

            return frappe.msgprint(
                "No replacement watch available in Finished Goods"
            );
        }

        let new_serial = serials[0];


        // Fetch Stock UOM
        const { message: item } = await frappe.db.get_value(
            'Item', frm.doc.item_code, 'stock_uom'
        );

        if (!item || !item.stock_uom)
            return frappe.msgprint("Stock UOM is missing");


        // Create Replacement Delivery Note
        frappe.new_doc('Delivery Note', {

            customer: frm.doc.customer,
            company: new_serial.company,
            custom_warranty_service_order: frm.doc.name,
            ignore_pricing_rule: 1,

            items: [{
                item_code: frm.doc.item_code,
                qty: 1,

                stock_uom: item.stock_uom,
                uom: item.stock_uom,
                conversion_factor: 1,

                warehouse: "Finished Goods - ZW",

                rate: 0,
                amount: 0,
                price_list_rate: 0,
                discount_percentage: 100,
                is_free_item: 1,

                use_serial_batch_fields: 1,
                serial_no: new_serial.name,
                batch_no: new_serial.batch_no
            }]

        });
    }
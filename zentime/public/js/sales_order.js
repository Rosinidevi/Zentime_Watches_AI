
frappe.ui.form.on("Sales Order", {
    refresh(frm) {
        if (frm.is_new() || frm.doc.docstatus !== 0 ||
            !frm.doc.custom_required_advance) return;
        frm.add_custom_button("Make Advance Payment", async () => {
            if (frm.is_dirty())
                return frappe.msgprint("Save the Sales Order first.");
            let { message } = await frappe.call(
                "zentime.overrides.advance_payment.get_advance_details",
                { sales_order: frm.doc.name }
            );
            if (message.pending <= 0)
                return frappe.msgprint("Advance already received.");
            frappe.new_doc("Payment Entry", {
                payment_type: "Receive",
                party_type: "Customer",
                party: frm.doc.customer,
                company: frm.doc.company
            }, doc => {
                doc.custom_advance_payment_order = frm.doc.name;
                doc.paid_amount = doc.received_amount = message.pending;

            });
        });
    }
});


// AI
frappe.ui.form.on('Sales Order', {
    refresh(frm) {

        console.log("Print Summary Loaded");

        if (!frm.is_new() && frm.doc.custom_is_customized) {

            frm.add_custom_button('Print Summary', () => {

                if (frm.is_dirty())
                    return frappe.msgprint("Save the Sales Order first.");

                window.open(
                    '/printview?doctype=Sales%20Order' +
                    '&name=' + encodeURIComponent(frm.doc.name) +
                    '&format=Customization%20Print%20Summary' +
                    '&no_letterhead=1',
                    '_blank'
                );

            });
        }
    }
});
# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

"""
Hooks into Sales Invoice lifecycle to keep Parcel.payment_status in sync.

Events handled:
  on_cancel  → parcel payment_status = Unpaid, sales_invoice cleared
  on_submit  → if invoice has parcel_reference, re-link and set payment status
               (covers amended invoices being re-submitted)
"""

import frappe
from frappe import _


def on_submit(doc, method=None):
    """
    When a Sales Invoice is submitted:
    - If parcel_reference is set, update the parcel's payment_status and sales_invoice link.
    - Covers both initial creation (via collect_parcel) and amendment re-submission.
    """
    parcel_name = doc.get("parcel_reference")
    if not parcel_name:
        return

    if not frappe.db.exists("Parcel", parcel_name):
        return

    new_payment_status = "Paid" if doc.is_pos else "Unpaid"

    frappe.db.set_value("Parcel", parcel_name, {
        "sales_invoice": doc.name,
        "payment_status": new_payment_status,
    })


def on_cancel(doc, method=None):
    """
    When a Sales Invoice is cancelled:
    - Find the linked parcel (via parcel_reference field).
    - Reset payment_status to Unpaid and clear the sales_invoice link.
    - If this invoice has an amended_from (i.e. it is itself a cancellation of an amendment),
      re-link to the previous invoice only if that one is still submitted.
    """
    parcel_name = doc.get("parcel_reference")
    if not parcel_name:
        return

    if not frappe.db.exists("Parcel", parcel_name):
        return

    # Check if there is already a newer submitted amendment for this parcel
    # (edge case: user cancelled an old amendment but a newer one exists)
    latest = frappe.db.get_value(
        "Sales Invoice",
        {
            "parcel_reference": parcel_name,
            "docstatus": 1,
            "name": ["!=", doc.name],
        },
        ["name", "is_pos"],
        order_by="creation desc",
        as_dict=True,
    )

    if latest:
        # A newer valid invoice exists — keep it linked
        frappe.db.set_value("Parcel", parcel_name, {
            "sales_invoice": latest["name"],
            "payment_status": "Paid" if latest["is_pos"] else "Unpaid",
        })
    else:
        # No other valid invoice — reset to Unpaid
        frappe.db.set_value("Parcel", parcel_name, {
            "sales_invoice": None,
            "payment_status": "Unpaid",
        })

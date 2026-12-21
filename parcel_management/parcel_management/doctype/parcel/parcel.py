# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import now_datetime


class Parcel(Document):

	def validate(self):
		self._calculate_item_amounts()
		self._validate_branches()
		self._validate_phones()
		self._validate_emails()

	def _calculate_item_amounts(self):
		"""Keep item amounts and the parcel total consistent on the server."""
		total = 0
		for item in self.items:
			item.amount = (item.qty or 0) * (item.rate or 0)
			total += item.amount
		self.amount = total

	def on_submit(self):
		if self.status not in ("Received",):
			frappe.throw(_("A newly submitted parcel must have status 'Received'."))

	# ------------------------------------------------------------------
	# Validations
	# ------------------------------------------------------------------

	def _validate_branches(self):
		if self.origin_branch == self.destination_branch:
			frappe.throw(_("Origin Branch and Destination Branch cannot be the same."))

	def _validate_phones(self):
		# Required fields
		for field, label in (
			("sender_phone", "Sender Phone"),
			("recipient_phone", "Recipient Phone"),
		):
			phone = self.get(field) or ""
			if not phone:
				frappe.throw(_("{0} is required.").format(label))
			if not _is_valid_ke_phone(phone):
				frappe.throw(
					_("{0} '{1}' is not a valid Kenyan phone number. "
					  "Use format 07XXXXXXXX or +2547XXXXXXXX.").format(label, phone)
				)

	def _validate_emails(self):
		# Optional — only validate when filled in
		for field, label in (
			("sender_email", "Sender Email"),
			("recipient_email", "Recipient Email"),
		):
			email = self.get(field) or ""
			if email and not _is_valid_email(email):
				frappe.throw(
					_("{0} '{1}' is not a valid email address.").format(label, email)
				)


# ------------------------------------------------------------------
# Whitelisted API functions (module-level)
# ------------------------------------------------------------------

@frappe.whitelist()
def create_invoice(parcel_name, payment_received=0, mode_of_payment="", paid_amount=0):
	"""
	Standalone invoice creation — callable at any point in the parcel lifecycle.
	Used for Pre-paid billing before collection, or any time the user needs
	to raise an invoice independently of the collect workflow.

	Returns dict: {invoice: <name>, payment_status: <Paid|Unpaid>}
	"""
	doc = frappe.get_doc("Parcel", parcel_name)

	if doc.docstatus != 1:
		frappe.throw(_("Parcel must be submitted before creating an invoice."))
	if doc.sales_invoice:
		frappe.throw(
			_("An invoice ({0}) already exists for this parcel.").format(doc.sales_invoice)
		)

	payment_received = frappe.utils.cint(payment_received)
	paid_amount = frappe.utils.flt(paid_amount)

	if payment_received:
		if not mode_of_payment:
			frappe.throw(_("Mode of Payment is required when recording payment."))
		if paid_amount <= 0:
			frappe.throw(_("Paid Amount must be greater than zero."))

	new_payment_status = "Paid" if payment_received else "Unpaid"

	invoice = _create_sales_invoice(
		doc,
		payment_received=payment_received,
		mode_of_payment=mode_of_payment,
		paid_amount=paid_amount,
	)

	doc.db_set("sales_invoice", invoice.name)
	doc.db_set("payment_status", new_payment_status)

	frappe.get_doc({
		"doctype": "Comment",
		"comment_type": "Info",
		"reference_doctype": "Parcel",
		"reference_name": doc.name,
		"content": _("Sales Invoice {0} created manually. Payment status: {1}.").format(
			invoice.name, new_payment_status
		),
	}).insert(ignore_permissions=True)

	return {"invoice": invoice.name, "payment_status": new_payment_status}


@frappe.whitelist()
def collect_parcel(parcel_name, collected_by, collector_phone="", collector_id_number="",
				   payment_received=0, mode_of_payment="", paid_amount=0):
	"""
	Marks a parcel as Collected.

	If an invoice already exists (e.g. pre-paid billing done earlier):
	  - Skips invoice creation.
	  - If payment_received=1, marks the existing invoice as paid via a Payment Entry.

	If no invoice exists yet:
	  - Creates one (POS if payment_received=1, standard otherwise).

	Returns dict: {invoice: <name>, payment_status: <Paid|Unpaid>}
	"""
	doc = frappe.get_doc("Parcel", parcel_name)

	if doc.docstatus != 1:
		frappe.throw(_("Parcel must be submitted."))
	if doc.status != "Ready for Pickup":
		frappe.throw(
			_("Parcel must be in 'Ready for Pickup' status to collect. Current status: {0}").format(doc.status)
		)
	if collector_phone and not _is_valid_ke_phone(collector_phone):
		frappe.throw(
			_("Collector Phone '{0}' is not a valid Kenyan phone number. "
			  "Use format 07XXXXXXXX or +2547XXXXXXXX.").format(collector_phone)
		)

	payment_received = frappe.utils.cint(payment_received)
	paid_amount = frappe.utils.flt(paid_amount)

	if payment_received:
		if not mode_of_payment:
			frappe.throw(_("Mode of Payment is required when payment is received."))
		if paid_amount <= 0:
			frappe.throw(_("Paid Amount must be greater than zero."))

	# Mark parcel collected
	doc.db_set("status", "Collected")
	doc.db_set("collected_by", collected_by)
	doc.db_set("collector_id_number", collector_id_number)
	doc.db_set("collector_phone", collector_phone)
	doc.db_set("collection_time", now_datetime())
	doc.reload()

	existing_invoice = doc.sales_invoice

	if existing_invoice:
		# Invoice already exists (pre-paid path) — just update payment status
		new_payment_status = doc.payment_status  # keep what it already is
		if payment_received and doc.payment_status != "Paid":
			# Record payment against the existing invoice
			_record_payment(existing_invoice, mode_of_payment, paid_amount)
			new_payment_status = "Paid"
			doc.db_set("payment_status", "Paid")
		invoice_name = existing_invoice
	else:
		# No invoice yet — create one now (Pay on Delivery path)
		new_payment_status = "Paid" if payment_received else "Unpaid"
		invoice = _create_sales_invoice(
			doc,
			payment_received=payment_received,
			mode_of_payment=mode_of_payment,
			paid_amount=paid_amount,
		)
		doc.db_set("sales_invoice", invoice.name)
		doc.db_set("payment_status", new_payment_status)
		invoice_name = invoice.name

	frappe.get_doc({
		"doctype": "Comment",
		"comment_type": "Info",
		"reference_doctype": "Parcel",
		"reference_name": doc.name,
		"content": _("Parcel collected. Invoice: {0}. Payment status: {1}.").format(
			invoice_name, new_payment_status
		),
	}).insert(ignore_permissions=True)

	return {"invoice": invoice_name, "payment_status": new_payment_status}


def _create_sales_invoice(doc, payment_received=0, mode_of_payment="", paid_amount=0):
	settings = frappe.get_single("Parcel Settings")
	if not settings.parcel_service_item:
		frappe.throw(
			_("Please set a 'Parcel Service Item' in Parcel Settings before collecting parcels.")
		)

	invoice_data = {
		"doctype": "Sales Invoice",
		"customer": doc.customer,
		"due_date": frappe.utils.today(),
		"parcel_reference": doc.name,
		"items": [
			{
				"item_code": settings.parcel_service_item,
				"item_name": "Parcel Service - {0}".format(doc.name),
				"description": "Parcel tracking number: {0}".format(doc.name),
				"qty": 1,
				"rate": doc.amount,
			}
		],
		"remarks": "Auto-generated from Parcel {0}".format(doc.name),
	}

	if payment_received:
		invoice_data["is_pos"] = 1
		invoice_data["payments"] = [
			{
				"mode_of_payment": mode_of_payment,
				"amount": paid_amount,
			}
		]

	invoice = frappe.get_doc(invoice_data)
	invoice.insert(ignore_permissions=True)
	invoice.submit()

	return invoice


def _record_payment(invoice_name, mode_of_payment, amount):
	"""Creates a Payment Entry against an existing submitted Sales Invoice."""
	invoice = frappe.get_doc("Sales Invoice", invoice_name)
	if invoice.outstanding_amount <= 0:
		return  # already fully paid

	payment = frappe.get_doc({
		"doctype": "Payment Entry",
		"payment_type": "Receive",
		"party_type": "Customer",
		"party": invoice.customer,
		"mode_of_payment": mode_of_payment,
		"paid_amount": amount,
		"received_amount": amount,
		"references": [
			{
				"reference_doctype": "Sales Invoice",
				"reference_name": invoice_name,
				"allocated_amount": amount,
			}
		],
		"reference_no": invoice_name,
		"reference_date": frappe.utils.today(),
	})
	payment.insert(ignore_permissions=True)
	payment.submit()


# ------------------------------------------------------------------
# Helpers
# ------------------------------------------------------------------

def _is_valid_ke_phone(phone: str) -> bool:
	"""Basic Kenyan phone number validation."""
	import re
	phone = phone.strip().replace(" ", "").replace("-", "")
	patterns = [
		r"^07\d{8}$",
		r"^\+2547\d{8}$",
		r"^2547\d{8}$",
		r"^01\d{8}$",
		r"^\+2541\d{8}$",
	]
	return any(re.match(p, phone) for p in patterns)


def _is_valid_email(email: str) -> bool:
	"""Simple RFC-5322-ish email validation."""
	import re
	email = email.strip()
	pattern = r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$"
	return bool(re.match(pattern, email))

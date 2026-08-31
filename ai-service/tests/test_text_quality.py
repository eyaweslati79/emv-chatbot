from app.services.text_quality import find_repeated_lines, has_substance, strip_page_furniture


def test_strips_running_header_and_footer_from_a_passage():
    # Exactly the shape the user reported: the quote opened with the running
    # header and footer before reaching the sentence that answers.
    raw = "\n".join([
        "11.2 Key Management Requirements",
        "Security and Key Management",
        "Page 116",
        "November 2011",
        "11.2.1",
        "Certification Authority Public Key Introduction",
        "When a payment system has decided that a new Certification Authority Public Key",
        "is to be introduced, a process is executed that ensures the distribution of the",
        "new key from the payment system to each acquirer.",
    ])

    cleaned = strip_page_furniture(raw, ["Security and Key Management"])

    assert cleaned.startswith("Certification Authority Public Key Introduction When a payment system")
    for furniture in ["11.2 Key Management Requirements", "Page 116", "November 2011", "Security and Key Management"]:
        assert furniture not in cleaned


def test_sentences_survive_byte_for_byte():
    sentence = (
        "The ICC shall return SW1 SW2 = '9000' and the ARQC computed over the data "
        "identified by tag '9F4A', using TLV encoding."
    )
    raw = f"Page 42\nNovember 2011\n{sentence}"

    assert sentence in strip_page_furniture(raw)


def test_finds_lines_the_document_repeats_on_most_pages():
    pages = [
        f"EMV 4.3 Book 2\nSecurity and Key Management\nBody text unique to page {i}."
        for i in range(10)
    ]

    repeated = find_repeated_lines(pages)

    assert "EMV 4.3 Book 2" in repeated
    assert "Security and Key Management" in repeated
    assert not any(line.startswith("Body text unique") for line in repeated)


def test_a_line_repeated_within_one_page_is_not_a_running_header():
    # Counting occurrences rather than pages would flag this wrongly.
    pages = ["Total\nTotal\nTotal\nSome body text here.", "Different page content entirely."]

    assert "Total" not in find_repeated_lines(pages)


def test_has_substance_rejects_headings_but_keeps_acronym_dense_prose():
    heading = "6 Offline Dynamic Data Authentication EMV 4.3 Book 2"
    dense = (
        "The ARQC and ARPC are returned in the GENERATE AC response with SW1 SW2 '9000', "
        "using TLV tags 9F4A, 9F32 and 8F over the APDU."
    )

    assert has_substance(heading) is False
    assert has_substance(dense) is True

# Spec: Sort the media list by rating

Roadmap task: "Sort the media list by rating". This spec describes what the feature does, not how to build it.

## Goal

A user can get their media list ordered by rating, highest first or lowest first. A client turns the sort on with the `sort=rating` query parameter of `GET /media` and chooses the direction with the `order` query parameter. Without `sort`, the list keeps its current order.

## Behavior

The feature is done when every item below is true.

### Turning the sort on

1. Without `sort`, `GET /media` returns items in the current order: newest first by `createdAt`, then by `id` from largest to smallest.
2. With `sort=rating`, `GET /media` returns items ordered by rating.
3. `order=desc` puts the highest rating first (5 to 1). `order=asc` puts the lowest rating first (1 to 5).
4. `sort=rating` without `order` works as `order=desc`.

### Order

5. Items without a rating stay in the list.
6. Items without a rating always come after all items with a rating, in both directions.
7. Rule 6 applies the same way to completed items without a rating and to items that are not completed.
8. Inside a group of items with the same rating, items keep the current order: newest first by `createdAt`, then by `id` from largest to smallest.
9. Inside the group of items without a rating, items keep the same order as in rule 8.
10. The order inside a group does not depend on `order`.

### Filter and pagination

11. The rating sort works together with the `status` filter and with pagination.
12. The API first applies the filter, then sorts the whole filtered list, then takes the requested page.
13. The response shape stays the same: `items`, `page`, `perPage`, `totalItems`, `totalPages`.
14. The sort does not change `totalItems` or `totalPages`.

### Invalid parameters

All errors below return `400` in the current validation error shape, `{ message, errors: { field: [...] } }`.

15. The only valid value of `sort` is `rating`. The only valid values of `order` are `asc` and `desc`. Values are case-sensitive: only these exact lowercase values are valid.
16. Any other value of `sort`, including an empty value and a value in another case, returns `400` with `sort` as the field.
17. Any other value of `order`, including an empty value and a value in another case, returns `400` with `order` as the field.
18. `order` without `sort=rating` returns `400` with `order` as the field.
19. `sort` or `order` that appears more than once in one request returns `400` with that parameter as the field, even when the values are the same.
20. Unknown query parameters with other names are ignored, as today.
21. Validation of `status`, `page` and `perPage` stays as it is.

### Unchanged rules

22. Users never see other users' items, with or without the sort.
23. The description of `GET /media` in `docs/openapi.yaml` covers `sort` and `order`, their allowed values, the default direction and the `400` cases (rule from `CLAUDE.md`).

## Edge cases

- Every item in the filtered list has no rating, for example `?status=in_progress&sort=rating`: the list comes in the current order, newest first.
- `?sort=rating&order=asc`: items rated 1 come first, items without a rating come last, not first.
- Two items have the same rating and the same `createdAt`: the item with the larger `id` comes first, with `asc` and with `desc`.
- The items without a rating are split across pages: they appear only after the last item with a rating, on that page and on the pages after it.
- `?order=asc` without `sort`: `400` with `order` as the field, not the default order.
- `?sort=Rating` or `?order=DESC`: `400` with the field of that parameter.
- `?sort=` or `?sort=rating&order=`: `400` with the field of the empty parameter.
- `?sort=rating&sort=rating` or `?sort=rating&order=desc&order=desc`: `400` with the field of the repeated parameter.
- The user has no items, or the filter matches none: `items` is empty, `totalItems` is `0`, as today.

## Out of scope

- Sorting by other fields: title, completion date, update date.
- Sorting by several fields chosen by the client.
- A choice of where items without a rating go: first or last.
- A filter by type. It is a separate roadmap task.
- A filter "only items with a rating", and search.
- Changes to the default page size and its maximum.
- Changes to the rating and completion rules.

## Open questions

None.

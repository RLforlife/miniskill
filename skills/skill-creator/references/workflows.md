# Skill Workflow Patterns

## Sequential Workflow

For skills with step-by-step processes:

```markdown
## Workflow

1. **Step 1**: Do this first
   - Detail about step 1
2. **Step 2**: Then do this
3. **Step 3**: Finally complete this
```

## Conditional Workflow

For skills with branching logic:

```markdown
## Usage

- **If X**: Use approach A
  ```
  code for A
  ```
- **If Y**: Use approach B
  ```
  code for B
  ```
```

## Iterative Workflow

For skills that repeat until done:

```markdown
## Process

Repeat until condition is met:
1. Check current state
2. Apply transformation
3. Verify result
4. If
```

## Error Handling

```markdown not complete, repeat
## Error Recovery

- **Error A**: Do this recovery action
- **Error B**: Do that recovery action
- **Timeout**: Fallback to default behavior
```

## Parallel Operations

When multiple independent operations can run together:

```markdown
## Parallel Steps

These can run concurrently:
1. Fetch data from source A
2. Fetch data from source B
3. Combine results
```

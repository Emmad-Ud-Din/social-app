//validate(schema) returns a middleware that checks the req.body against the schema
//Valid: req.body is replaced by clean data (trimmed, unknown fields removed).
//Invalid: 400 with the first problem's message.

function validate(schema){
    return (req, res, next )=>{
        const result = schema.safeParse(req.body ?? {});
        if(!result.success){
            const message= result.error.issues[0].message;
            return res.status(400).json({error:message});
        }
        req.body=result.data;
        next();
    }
}

module.exports = validate;

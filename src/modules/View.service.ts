import Errors, { HttpCode, Message } from "../libs/Errors";
import { ViewInput } from "../libs/types/view";
import ViewModel from "../schema/View.model";



class ViewService {
    private readonly viewModel;

    constructor() {
        this.viewModel = ViewModel;
    }

    public async insertMemberView(input: ViewInput): Promise<boolean> {
        try {
            await this.viewModel.create(input);
            return true;
        } catch (err) {
            if (typeof err === "object" && err !== null && "code" in err && err.code === 11000) {
                return false;
            }
            console.log("error: model:insertmemberView", err)
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

}


export default ViewService;
